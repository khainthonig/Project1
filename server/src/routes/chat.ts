import { Router, Request, Response, NextFunction } from 'express';
import { Category, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { generateGeminiJson } from '../utils/gemini';
import { haversineDistanceKm } from '../utils/geo';
import { aiLimiter } from '../middlewares/rateLimit';

const router = Router();

const chatBodySchema = z.object({
  message: z.string().trim().min(1).max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(600),
      })
    )
    .max(10)
    .optional(),
  userLat: z.number().min(-90).max(90).optional(),
  userLng: z.number().min(-180).max(180).optional(),
});

interface ChatFilters {
  q?: string | null;
  category?: Category | null;
  district?: string | null;
  priceMax?: number | null;
  tagSlugs?: string[];
  nearUser?: boolean;
}

interface GeminiChatOutput {
  reply: string;
  filters: ChatFilters;
}

function parseChatRuleBased(message: string): GeminiChatOutput {
  const lower = message.toLowerCase();

  let category: Category | null = null;
  if (/(cà phê|ca phe|cafe|coffee|trà|tra|deadline|ngồi làm)/i.test(lower)) {
    category = 'CAFE';
  } else if (/(ăn|an|bún|phở|pho|lẩu|lau|nướng|nuong|cơm|nhậu|nhau|uống bia|tối)/i.test(lower)) {
    category = 'FOOD';
  } else if (/(chơi|choi|hẹn hò|hen ho|chill|dạo|xem phim|vui)/i.test(lower)) {
    category = 'ENTERTAINMENT';
  }

  const districtKeywords = [
    'Hoàn Kiếm',
    'Tây Hồ',
    'Cầu Giấy',
    'Đống Đa',
    'Ba Đình',
    'Hai Bà Trưng',
    'Thanh Xuân',
    'Hà Đông',
    'Long Biên',
    'Nam Từ Liêm',
    'Bắc Từ Liêm',
    'Hoàng Mai',
    'Hồ Tây',
    'Phố Cổ',
  ];
  let district: string | null = null;
  for (const d of districtKeywords) {
    if (lower.includes(d.toLowerCase())) {
      district = d === 'Hồ Tây' ? 'Tây Hồ' : d === 'Phố Cổ' ? 'Hoàn Kiếm' : d;
      break;
    }
  }

  let priceMax: number | null = null;
  const priceMatch = lower.match(/(?:dưới|duoi|<|tầm|tam|khoảng|khoang)\s*(\d{2,3})\s*k/i);
  if (priceMatch) {
    priceMax = Number(priceMatch[1]) * 1000;
  }

  const nearUser = /(gần đây|gan day|gần tôi|gan toi|gần chỗ|gan cho|quanh đây)/i.test(lower);

  return {
    reply: 'Mình đã tìm các địa điểm phù hợp nhất trong dữ liệu Gặp tý không cho bạn đây:',
    filters: {
      category,
      district,
      priceMax,
      tagSlugs: [],
      nearUser,
    },
  };
}

function buildPlaceWhere(filters: ChatFilters): Prisma.PlaceWhereInput {
  const where: Prisma.PlaceWhereInput = { status: 'APPROVED' };

  if (filters.category) {
    where.category = filters.category;
  }

  if (filters.district) {
    where.district = { contains: filters.district, mode: 'insensitive' };
  }

  if (filters.priceMax && filters.priceMax > 0) {
    where.OR = [
      { priceMax: { lte: filters.priceMax } },
      { priceMin: { lte: filters.priceMax } },
    ];
  }

  if (filters.tagSlugs && filters.tagSlugs.length > 0) {
    where.tags = {
      some: {
        tag: {
          slug: { in: filters.tagSlugs },
        },
      },
    };
  }

  if (filters.q) {
    const keyword = filters.q.trim();
    if (keyword) {
      where.AND = [
        {
          OR: [
            { name: { contains: keyword, mode: 'insensitive' } },
            { description: { contains: keyword, mode: 'insensitive' } },
            { address: { contains: keyword, mode: 'insensitive' } },
          ],
        },
      ];
    }
  }

  return where;
}

// POST /api/chat
router.post('/', aiLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { message, history = [], userLat, userLng } = chatBodySchema.parse(req.body);
    const hasCoords = typeof userLat === 'number' && typeof userLng === 'number';

    const [allTags, districtRows] = await Promise.all([
      prisma.tag.findMany({ select: { slug: true, name: true } }),
      prisma.place.findMany({
        where: { status: 'APPROVED' },
        select: { district: true },
        distinct: ['district'],
        take: 40,
      }),
    ]);

    const availableDistricts = districtRows.map((d) => d.district);
    const apiKey = process.env.GEMINI_API_KEY;

    let parsed: GeminiChatOutput;
    let engine: 'gemini' | 'rule-based' = 'rule-based';

    if (apiKey) {
      const historyText =
        history.length > 0
          ? history
              .slice(-6)
              .map((h) => `${h.role === 'user' ? 'Người dùng' : 'Trợ lý'}: ${h.text}`)
              .join('\n')
          : 'Chưa có';

      const prompt = `Bạn là trợ lý AI của nền tảng "Gặp tý không?" — cẩm nang rủ đi chơi, ăn uống và cà phê tại Hà Nội.
Nhiệm vụ của bạn là hiểu nhu cầu của người dùng và chuyển thành bộ lọc JSON để hệ thống truy vấn dữ liệu thật từ PostgreSQL (tuyệt đối KHÔNG tự bịa tên quán trong câu trả lời).

Danh sách Tag hiện có trong hệ thống (slug: name):
${allTags.map((t) => `- ${t.slug}: ${t.name}`).join('\n') || '(chưa có tag)'}

Một số khu vực/phường hiện có trong DB:
${availableDistricts.join(', ') || 'Phường Hoàn Kiếm, Phường Tây Hồ, Phường Cầu Giấy, Phường Ba Đình, Phường Đống Đa'}

Người dùng ${hasCoords ? 'ĐÃ bật chia sẻ vị trí hiện tại' : 'CHƯA bật vị trí'}.

Lịch sử hội thoại gần nhất:
${historyText}

Tin nhắn mới của người dùng:
"""
${message}
"""

Hãy trả về ĐÚNG 1 JSON object với cấu trúc:
{
  "reply": "Câu trả lời thân thiện, ngắn gọn (1-2 câu) bằng tiếng Việt, gợi mở đúng nhu cầu người dùng, không bịa tên quán.",
  "filters": {
    "q": string | null (từ khóa ngắn như tên món, phong cách nếu cần tìm theo tên/mô tả; để null nếu đã lọc bằng category/tag/district),
    "category": "CAFE" | "FOOD" | "ENTERTAINMENT" | null,
    "district": string | null (tên quận/phường ngắn gọn, VD: "Cầu Giấy", "Tây Hồ", "Hoàn Kiếm", hoặc null nếu không nhắc khu vực),
    "priceMax": number | null (mức giá tối đa bằng VND, VD: 60000),
    "tagSlugs": string[] (chọn tối đa 3 slug phù hợp nhất từ danh sách Tag ở trên, hoặc []),
    "nearUser": boolean (true nếu người dùng hỏi gần đây/gần tôi/quanh đây)
  }
}`;

      try {
        const result = await generateGeminiJson<GeminiChatOutput>(apiKey, prompt, 0.2);
        parsed = {
          reply:
            result.data.reply?.trim() ||
            'Mình đã lọc giúp bạn các địa điểm phù hợp nhất đây:',
          filters: {
            q: result.data.filters?.q || null,
            category: result.data.filters?.category || null,
            district: result.data.filters?.district || null,
            priceMax:
              typeof result.data.filters?.priceMax === 'number'
                ? result.data.filters.priceMax
                : null,
            tagSlugs: Array.isArray(result.data.filters?.tagSlugs)
              ? result.data.filters.tagSlugs.filter((s) =>
                  allTags.some((t) => t.slug === s)
                )
              : [],
            nearUser: Boolean(result.data.filters?.nearUser),
          },
        };
        engine = 'gemini';
      } catch {
        parsed = parseChatRuleBased(message);
      }
    } else {
      parsed = parseChatRuleBased(message);
    }

    const baseFilters = parsed.filters;
    const includeTags = { tags: { include: { tag: true } } } as const;
    const defaultOrderBy: Prisma.PlaceOrderByWithRelationInput[] = [
      { avgRating: 'desc' },
      { reviewCount: 'desc' },
    ];

    // Query with strict filters first, then relax gracefully if empty
    let places = await prisma.place.findMany({
      where: buildPlaceWhere(baseFilters),
      orderBy: defaultOrderBy,
      include: includeTags,
      take: hasCoords ? 50 : 4,
    });

    let relaxed = false;
    if (places.length === 0 && (baseFilters.q || (baseFilters.tagSlugs && baseFilters.tagSlugs.length > 0))) {
      relaxed = true;
      places = await prisma.place.findMany({
        where: buildPlaceWhere({
          ...baseFilters,
          q: null,
          tagSlugs: [],
        }),
        orderBy: defaultOrderBy,
        include: includeTags,
        take: hasCoords ? 50 : 4,
      });
    }

    if (places.length === 0 && baseFilters.priceMax) {
      relaxed = true;
      places = await prisma.place.findMany({
        where: buildPlaceWhere({
          category: baseFilters.category,
          district: baseFilters.district,
        }),
        orderBy: defaultOrderBy,
        include: includeTags,
        take: hasCoords ? 50 : 4,
      });
    }

    if (places.length === 0 && baseFilters.district) {
      relaxed = true;
      places = await prisma.place.findMany({
        where: buildPlaceWhere({
          category: baseFilters.category,
        }),
        orderBy: defaultOrderBy,
        include: includeTags,
        take: hasCoords ? 50 : 4,
      });
    }

    const enriched = places.map((place) => {
      const distanceKm =
        hasCoords && place.latitude != null && place.longitude != null
          ? Math.round(
              haversineDistanceKm(
                userLat,
                userLng,
                place.latitude,
                place.longitude
              ) * 100
            ) / 100
          : null;

      return {
        ...place,
        distanceKm,
        tags: place.tags.map((pt) => pt.tag),
      };
    });

    if (hasCoords && baseFilters.nearUser) {
      enriched.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    const finalPlaces = enriched.slice(0, 4);

    let reply = parsed.reply;
    if (finalPlaces.length === 0) {
      reply =
        'Hiện chưa có địa điểm nào khớp yêu cầu này trong hệ thống. Bạn thử hỏi khu vực hoặc loại hình khác xem sao nhé!';
    } else if (relaxed) {
      reply = `${reply} (Chưa có quán khớp 100% mọi tiêu chí nên mình gợi ý thêm các lựa chọn gần sát nhất nhé!)`;
    } else if (baseFilters.nearUser && !hasCoords) {
      reply = `${reply} (Bạn có thể bật vị trí ở trang Chủ hoặc Khám phá để mình xếp theo khoảng cách gần bạn nhất nhé!)`;
    }

    res.json({
      reply,
      places: finalPlaces,
      filters: baseFilters,
      engine,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
