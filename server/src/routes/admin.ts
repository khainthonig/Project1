import { Router, Response, NextFunction } from 'express';
import { Category, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAdmin, requireAuth } from '../middlewares/auth';

const router = Router();

router.use(requireAuth, requireAdmin);

const updateRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

const parseCaptionSchema = z.object({
  caption: z.string().trim().min(5, 'Vui lòng dán nội dung caption dài hơn.'),
});

interface ParsedPlaceDraft {
  name: string;
  slug: string;
  category: Category;
  district: string;
  address: string;
  priceMin: number;
  priceMax: number;
  openTime: string;
  closeTime: string;
  description: string;
  sourceUrl: string;
}

function toSlug(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function parseCaptionRuleBased(caption: string): ParsedPlaceDraft {
  const lines = caption
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const urlMatch = caption.match(/https?:\/\/[^\s]+/i);
  const addressLine = lines.find((l) =>
    /(địa chỉ|đ\/c|add|📍|phố|đường|ngõ|ngách|\b\d+\s+[A-ZÀ-Ỹ])/i.test(l)
  );
  const streetMatch = caption.match(
    /\b\d+[A-Za-zÀ-ỹ0-9/]*\s+(?:[A-ZÀ-Ỹa-zà-ỹ]+\s+){1,4}(?=(?:lẩu|nướng|cà phê|cafe|trà|phở|bún|quán|,|\.|\n|$))/i
  );

  let address = '';
  if (lines.length > 1 && addressLine) {
    address = addressLine
      .replace(/^(📍|địa chỉ|đ\/c|add)\s*:?\s*/i, '')
      .trim();
  } else if (streetMatch) {
    address = streetMatch[0].trim();
  }

  let rawName = (lines[0] || 'Địa điểm mới')
    .replace(/^(quán|tên|📍|☕|🍜|✨)\s*:?\s*/i, '')
    .trim();
  if (rawName.length > 45) {
    const shortPart = rawName.split(/[,.;:-]/)[0].trim();
    rawName =
      shortPart.length >= 6 && shortPart.length <= 50
        ? shortPart
        : rawName.slice(0, 45).trim();
  }

  const timeMatch = caption.match(
    /(\d{1,2}[:h]\d{0,2})\s*[-–~đến]+\s*(\d{1,2}[:h]\d{0,2})/i
  );
  const normalizeTime = (t?: string) => {
    if (!t) return '';
    const cleaned = t.toLowerCase().replace('h', ':');
    const [h, m] = cleaned.split(':');
    return `${h.padStart(2, '0')}:${(m || '00').padStart(2, '0')}`;
  };

  const priceMatches = [...caption.matchAll(/(\d{2,3})\s*(k|cành|nghìn)/gi)].map(
    (m) => Number(m[1]) * 1000
  );
  const priceMin = priceMatches.length > 0 ? Math.min(...priceMatches) : 35000;
  const priceMax = priceMatches.length > 0 ? Math.max(...priceMatches) : 80000;

  let category: Category = Category.CAFE;
  if (/(phở|bún|lẩu|nướng|cơm|bánh|ăn|nhà hàng|quán ăn)/i.test(caption)) {
    category = Category.FOOD;
  } else if (
    /(workshop|triển lãm|vui chơi|xem phim|bảo tàng|tổ hợp|boardgame)/i.test(
      caption
    )
  ) {
    category = Category.ENTERTAINMENT;
  }

  return {
    name: rawName,
    slug: toSlug(rawName) || `dia-diem-${Date.now()}`,
    category,
    district: 'Phường Hoàn Kiếm',
    address,
    priceMin,
    priceMax,
    openTime: normalizeTime(timeMatch?.[1]) || '07:30',
    closeTime: normalizeTime(timeMatch?.[2]) || '22:30',
    description: caption.replace(/#\S+/g, '').trim().slice(0, 1000),
    sourceUrl: urlMatch ? urlMatch[0] : '',
  };
}

// GET /api/admin/users?q=
router.get('/users', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const users = await prisma.user.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            reviews: true,
            favorites: true,
          },
        },
      },
    });

    res.json({ items: users });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id/role
router.patch(
  '/users/:id/role',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { role } = updateRoleSchema.parse(req.body);

      if (id === req.user!.userId && role !== Role.ADMIN) {
        res.status(400).json({
          message: 'Không thể tự hạ quyền tài khoản Admin đang đăng nhập.',
        });
        return;
      }

      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
        return;
      }

      const updated = await prisma.user.update({
        where: { id },
        data: { role },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/admin/users/:id
router.delete(
  '/users/:id',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);

      if (id === req.user!.userId) {
        res.status(400).json({
          message: 'Không thể tự xóa tài khoản đang đăng nhập.',
        });
        return;
      }

      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
        return;
      }

      await prisma.user.delete({ where: { id } });
      res.json({ message: 'Đã xóa tài khoản thành công.' });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/reviews?q=
router.get(
  '/reviews',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const reviews = await prisma.review.findMany({
        where: q
          ? {
              OR: [
                { comment: { contains: q, mode: 'insensitive' } },
                { user: { name: { contains: q, mode: 'insensitive' } } },
                { place: { name: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : undefined,
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
          place: {
            select: { id: true, name: true, slug: true },
          },
        },
      });

      res.json({ items: reviews });
    } catch (err) {
      next(err);
    }
  }
);

let cachedGeminiModels: { key: string; models: string[]; fetchedAt: number } | null =
  null;

async function getAvailableFlashModels(apiKey: string): Promise<string[]> {
  const now = Date.now();
  if (
    cachedGeminiModels &&
    cachedGeminiModels.key === apiKey &&
    now - cachedGeminiModels.fetchedAt < 10 * 60 * 1000
  ) {
    return cachedGeminiModels.models;
  }

  const fallbackList = [
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
    'gemini-2.5-flash',
  ];

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
        apiKey
      )}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return fallbackList;

    const data = (await res.json()) as {
      models?: Array<{
        name: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const candidates = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter(
        (name) =>
          /^gemini-/.test(name) &&
          !/-(tts|image|transcribe|robotics|computer-use|audio)/i.test(name) &&
          /(flash|argon|neon)/i.test(name)
      );

    // Ưu tiên phiên bản mới nhất lên đầu
    const prioritized = candidates.sort((a, b) => {
      if (a === 'gemini-flash-latest') return -1;
      if (b === 'gemini-flash-latest') return 1;
      return b.localeCompare(a, undefined, { numeric: true });
    });

    const selected =
      prioritized.length > 0 ? prioritized.slice(0, 6) : fallbackList;
    cachedGeminiModels = { key: apiKey, models: selected, fetchedAt: now };
    return selected;
  } catch {
    return fallbackList;
  }
}

// POST /api/admin/parse-caption
router.post(
  '/parse-caption',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { caption } = parseCaptionSchema.parse(req.body);
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        res.json({
          parsed: parseCaptionRuleBased(caption),
          engine: 'rule-based',
        });
        return;
      }

      const prompt = `Bạn là trợ lý trích xuất dữ liệu địa điểm ăn uống, cà phê, vui chơi tại Hà Nội.
Từ đoạn caption mạng xã hội sau đây, hãy trích xuất và trả về ĐÚNG 1 JSON object với các trường:
- "name": string (tên quán/địa điểm ngắn gọn, dễ nhớ)
- "slug": string (chữ thường không dấu nối bằng dấu gạch ngang, VD: lau-15-hang-tre)
- "category": "CAFE" | "FOOD" | "ENTERTAINMENT"
- "district": string (tên phường/xã mới tại Hà Nội, luôn có tiền tố "Phường " hoặc "Xã ", VD: "Phường Hoàn Kiếm", "Phường Cửa Nam", "Phường Tây Hồ", "Phường Ba Đình", "Phường Đống Đa", "Phường Cầu Giấy")
- "address": string (địa chỉ cụ thể, VD: "15 Hàng Tre")
- "priceMin": number (giá thấp nhất bằng VND, VD: 35000; ước lượng nếu không ghi rõ)
- "priceMax": number (giá cao nhất bằng VND, VD: 150000)
- "openTime": string (định dạng HH:mm, VD: "18:00")
- "closeTime": string (định dạng HH:mm, VD: "05:00")
- "description": string (mô tả ngắn gọn, hấp dẫn 2-3 câu bằng tiếng Việt, bỏ hashtag rác)
- "sourceUrl": string (URL Facebook/TikTok/Threads nếu có trong caption, không có để "")

Caption:
"""
${caption}
"""`;

      try {
        const modelsToTry = await getAvailableFlashModels(apiKey);
        let rawText = '';
        let usedModel = '';

        for (const model of modelsToTry) {
          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
              apiKey
            )}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(15000),
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  responseMimeType: 'application/json',
                  temperature: 0.2,
                },
              }),
            }
          );

          if (geminiRes.ok) {
            const data = (await geminiRes.json()) as {
              candidates?: Array<{
                content?: {
                  parts?: Array<{ text?: string; thought?: boolean }>;
                };
              }>;
            };
            const parts = data.candidates?.[0]?.content?.parts || [];
            const nonThought = parts.filter((p) => !p.thought && p.text);
            rawText = nonThought.map((p) => p.text).join('\n').trim();
            if (rawText) {
              usedModel = model;
              break;
            }
          }
        }

        if (!rawText) {
          throw new Error('All available Gemini models failed');
        }

        const fencedMatch = rawText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i);
        const braceMatch = rawText.match(/\{[\s\S]*\}/);
        const jsonString = fencedMatch?.[1] || braceMatch?.[0] || rawText;
        const parsedJson = JSON.parse(jsonString) as Partial<ParsedPlaceDraft>;

        const fallback = parseCaptionRuleBased(caption);
        const merged: ParsedPlaceDraft = {
          name: parsedJson.name || fallback.name,
          slug: parsedJson.slug ? toSlug(parsedJson.slug) : fallback.slug,
          category:
            parsedJson.category &&
            Object.values(Category).includes(parsedJson.category)
              ? parsedJson.category
              : fallback.category,
          district: parsedJson.district || fallback.district,
          address: parsedJson.address ?? fallback.address,
          priceMin:
            typeof parsedJson.priceMin === 'number'
              ? parsedJson.priceMin
              : fallback.priceMin,
          priceMax:
            typeof parsedJson.priceMax === 'number'
              ? parsedJson.priceMax
              : fallback.priceMax,
          openTime: parsedJson.openTime || fallback.openTime,
          closeTime: parsedJson.closeTime || fallback.closeTime,
          description: parsedJson.description || fallback.description,
          sourceUrl: parsedJson.sourceUrl ?? fallback.sourceUrl,
        };

        res.json({ parsed: merged, engine: 'gemini', model: usedModel });
      } catch (aiErr) {
        console.warn('Gemini parse failed, falling back to rules:', aiErr);
        res.json({
          parsed: parseCaptionRuleBased(caption),
          engine: 'rule-based',
        });
      }
    } catch (err) {
      next(err);
    }
  }
);

export default router;
