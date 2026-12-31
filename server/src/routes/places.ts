import { Router, Request, Response, NextFunction } from 'express';
import { Category, PlaceStatus, Prisma, ReportReason, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, optionalAuth, requireAdmin, requireAuth } from '../middlewares/auth';
import { deleteCloudinaryByUrl } from './upload';
import { generateGeminiJson } from '../utils/gemini';
import { haversineDistanceKm } from '../utils/geo';
import { isPlaceOpenNow } from '../utils/openHours';
import { aiLimiter, placeCreateLimiter } from '../middlewares/rateLimit';
import {
  findDuplicateMatches,
  normalizeVietnameseText,
} from '../utils/duplicateCheck';
import { normalizeVietnamese } from '../utils/text';

const router = Router();

const branchSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  district: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(300),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  openTime: z.string().trim().max(20).optional().nullable(),
  closeTime: z.string().trim().max(20).optional().nullable(),
  openingSlots: z.string().trim().max(150).optional().nullable(),
});

const placeBodySchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(/^[a-z0-9-]+$/, 'Slug chỉ gồm chữ thường, số và dấu gạch ngang'),
  description: z.string().trim().min(10).max(3000),
  category: z.nativeEnum(Category),
  district: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(300),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  priceMin: z.number().int().min(0).optional(),
  priceMax: z.number().int().min(0).optional(),
  openTime: z.string().trim().max(20).optional(),
  closeTime: z.string().trim().max(20).optional(),
  openingSlots: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(30).optional(),
  images: z.array(z.string().url()).default([]),
  menuImages: z.array(z.string().url()).default([]),
  sourceUrl: z.string().trim().url().optional().or(z.literal('')),
  tagSlugs: z.array(z.string().trim()).optional(),
  tagNames: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  branches: z.array(branchSchema).max(30).optional(),
});

function toTagSlug(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

async function resolveTagIds(
  tx: Prisma.TransactionClient,
  tagSlugs?: string[],
  tagNames?: string[]
): Promise<string[]> {
  const ids = new Set<string>();

  if (tagSlugs && tagSlugs.length > 0) {
    const existing = await tx.tag.findMany({
      where: { slug: { in: tagSlugs } },
      select: { id: true },
    });
    existing.forEach((t) => ids.add(t.id));
  }

  if (tagNames && tagNames.length > 0) {
    for (const rawName of tagNames) {
      const cleanName = rawName.replace(/^#+/, '').trim();
      const slug = toTagSlug(cleanName);
      if (!cleanName || !slug) continue;
      const upserted = await tx.tag.upsert({
        where: { slug },
        update: {},
        create: { name: cleanName, slug },
        select: { id: true },
      });
      ids.add(upserted.id);
    }
  }

  return Array.from(ids);
}

function calcPointDistanceKm(
  hasUserCoords: boolean,
  userLat: number,
  userLng: number,
  lat?: number | null,
  lng?: number | null
): number | null {
  if (!hasUserCoords || lat == null || lng == null) return null;
  return Math.round(haversineDistanceKm(userLat, userLng, lat, lng) * 100) / 100;
}

const MAP_PLACE_SELECT = {
  id: true,
  name: true,
  slug: true,
  category: true,
  district: true,
  address: true,
  latitude: true,
  longitude: true,
  openTime: true,
  closeTime: true,
  openingSlots: true,
  branches: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      placeId: true,
      name: true,
      district: true,
      address: true,
      latitude: true,
      longitude: true,
      openTime: true,
      closeTime: true,
      openingSlots: true,
    },
  },
} satisfies Prisma.PlaceSelect;

function formatPlaceWithBranches<
  T extends {
    latitude: number | null;
    longitude: number | null;
    tags?: Array<{ tag: unknown }>;
    branches: Array<{
      latitude: number | null;
      longitude: number | null;
    }>;
  },
>(place: T, hasUserCoords: boolean, userLat: number, userLng: number) {
  const branches = place.branches.map((b) => ({
    ...b,
    distanceKm: calcPointDistanceKm(
      hasUserCoords,
      userLat,
      userLng,
      b.latitude,
      b.longitude
    ),
  }));

  const branchDistances = branches
    .map((b) => b.distanceKm)
    .filter((d): d is number => d !== null);

  const distanceKm =
    branchDistances.length > 0
      ? Math.min(...branchDistances)
      : calcPointDistanceKm(
          hasUserCoords,
          userLat,
          userLng,
          place.latitude,
          place.longitude
        );

  return {
    ...place,
    branches,
    distanceKm,
    tags: (place.tags ?? []).map((pt) => pt.tag),
  };
}

// GET /api/places?q=&category=&district=&tag=&minPrice=&maxPrice=&sort=&page=&limit=
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      q,
      category,
      district,
      tag,
      minPrice,
      maxPrice,
      lat,
      lng,
      radiusKm,
      openNow,
      forMap,
      sort = 'popular',
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    const isMapMode = forMap === 'true';
    const pageNum = Math.max(1, Number(page) || 1);
    const maxLimit = isMapMode ? 300 : 50;
    const limitNum = Math.min(
      maxLimit,
      Math.max(1, Number(limit) || (isMapMode ? 300 : 12))
    );
    const skip = (pageNum - 1) * limitNum;

    const userLat = lat !== undefined && lat !== '' ? Number(lat) : NaN;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : NaN;
    const hasUserCoords = !Number.isNaN(userLat) && !Number.isNaN(userLng);
    const maxRadius =
      radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : NaN;

    const where: Prisma.PlaceWhereInput = {
      status: PlaceStatus.APPROVED,
    };

    const andConditions: Prisma.PlaceWhereInput[] = [];

    const hasKeyword = Boolean(q && q.trim());
    const normQ = hasKeyword ? normalizeVietnamese(q!.trim()) : '';
    const hasDistrict = Boolean(district && district.trim());
    const normDist = hasDistrict ? normalizeVietnamese(district!.trim()) : '';

    if (category && Object.values(Category).includes(category as Category)) {
      where.category = category as Category;
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    if (tag && tag.trim()) {
      where.tags = {
        some: {
          tag: { slug: tag.trim() },
        },
      };
    }

    if (minPrice !== undefined && !Number.isNaN(Number(minPrice))) {
      where.priceMax = { gte: Number(minPrice) };
    }

    if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) {
      where.priceMin = { lte: Number(maxPrice) };
    }

    let orderBy: Prisma.PlaceOrderByWithRelationInput[] = [
      { reviewCount: 'desc' },
      { viewCount: 'desc' },
      { avgRating: 'desc' },
    ];
    if (sort === 'rating') {
      orderBy = [{ avgRating: 'desc' }, { reviewCount: 'desc' }];
    } else if (sort === 'views') {
      orderBy = [{ viewCount: 'desc' }, { avgRating: 'desc' }];
    } else if (sort === 'newest') {
      orderBy = [{ createdAt: 'desc' }];
    } else if (sort === 'price_asc') {
      orderBy = [{ priceMin: 'asc' }];
    }

    const filterOpenNow = openNow === 'true';

    if (
      hasKeyword ||
      hasDistrict ||
      filterOpenNow ||
      (hasUserCoords && (sort === 'nearest' || !Number.isNaN(maxRadius)))
    ) {
      const allMatching = isMapMode
        ? await prisma.place.findMany({
            where,
            orderBy,
            select: MAP_PLACE_SELECT,
          })
        : await prisma.place.findMany({
            where,
            orderBy,
            include: {
              tags: {
                include: { tag: true },
              },
              branches: {
                orderBy: { sortOrder: 'asc' },
              },
            },
          });

      let enriched = allMatching.map((place) =>
        formatPlaceWithBranches(place, hasUserCoords, userLat, userLng)
      );

      if (hasKeyword) {
        enriched = enriched.filter((p) => {
          const textPool: Array<string | null | undefined> = [
            p.name,
            p.address,
            p.district,
          ];
          if ('description' in p && typeof p.description === 'string') {
            textPool.push(p.description);
          }
          for (const b of p.branches) {
            textPool.push(b.name, b.address, b.district);
          }
          for (const t of p.tags as Array<{ name?: string; slug?: string }>) {
            textPool.push(t?.name, t?.slug);
          }
          return textPool.some(
            (field) => field && normalizeVietnamese(field).includes(normQ)
          );
        });
      }

      if (hasDistrict) {
        enriched = enriched.filter(
          (p) =>
            normalizeVietnamese(p.district) === normDist ||
            p.branches.some((b) => normalizeVietnamese(b.district) === normDist)
        );
      }

      if (filterOpenNow) {
        enriched = enriched.filter((p) =>
          p.branches.length > 0
            ? p.branches.some((b) =>
                isPlaceOpenNow(b.openTime, b.closeTime, b.openingSlots)
              )
            : isPlaceOpenNow(p.openTime, p.closeTime, p.openingSlots)
        );
      }

      if (hasUserCoords && !Number.isNaN(maxRadius) && maxRadius > 0) {
        enriched = enriched.filter(
          (p) => p.distanceKm !== null && p.distanceKm <= maxRadius
        );
      }

      if (hasUserCoords && sort === 'nearest') {
        enriched.sort((a, b) => {
          if (a.distanceKm === null && b.distanceKm === null) return 0;
          if (a.distanceKm === null) return 1;
          if (b.distanceKm === null) return -1;
          return a.distanceKm - b.distanceKm;
        });
      }

      const total = enriched.length;
      const paged = enriched.slice(skip, skip + limitNum);

      res.json({
        items: paged,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
      return;
    }

    const [items, total] = await Promise.all([
      isMapMode
        ? prisma.place.findMany({
            where,
            orderBy,
            skip,
            take: limitNum,
            select: MAP_PLACE_SELECT,
          })
        : prisma.place.findMany({
            where,
            orderBy,
            skip,
            take: limitNum,
            include: {
              tags: {
                include: { tag: true },
              },
              branches: {
                orderBy: { sortOrder: 'asc' },
              },
            },
          }),
      prisma.place.count({ where }),
    ]);

    const formatted = items.map((place) =>
      formatPlaceWithBranches(place, hasUserCoords, userLat, userLng)
    );

    res.json({
      items: formatted,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/places/meta/filters - Danh sách quận & tags để dựng bộ lọc UI
router.get(
  '/meta/filters',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [tagRows, districtRows] = await Promise.all([
        prisma.tag.findMany({
          where: {
            places: {
              some: {
                place: { status: PlaceStatus.APPROVED },
              },
            },
          },
          select: {
            id: true,
            name: true,
            slug: true,
            _count: {
              select: {
                places: {
                  where: { place: { status: PlaceStatus.APPROVED } },
                },
              },
            },
          },
          orderBy: { name: 'asc' },
        }),
        prisma.place.findMany({
          where: { status: PlaceStatus.APPROVED },
          distinct: ['district'],
          select: { district: true },
          orderBy: { district: 'asc' },
        }),
      ]);

      const tags = tagRows
        .sort((a, b) => b._count.places - a._count.places || a.name.localeCompare(b.name, 'vi'))
        .map(({ id, name, slug }) => ({ id, name, slug }));

      res.json({
        tags,
        districts: districtRows.map((row) => row.district),
      });
    } catch (err) {
      next(err);
    }
  }
);

const smartSearchSchema = z.object({
  query: z.string().trim().min(1).max(300),
});

interface SmartSearchFilters {
  q?: string | null;
  category?: Category | null;
  district?: string | null;
  maxPrice?: number | null;
  tag?: string | null;
  sort?: 'popular' | 'rating' | 'newest' | 'price_asc' | 'nearest' | null;
}

interface SmartSearchResult {
  filters: SmartSearchFilters;
  summary: string;
}

const HANOI_AREA_ALIASES: Array<{ keywords: string[]; district: string }> = [
  {
    keywords: [
      'ho tay',
      'tay ho',
      'quang an',
      'au co',
      'trich sai',
      'xuan dieu',
      'thuy khue',
      'lac long quan',
      'nhat chieu',
      'tu lien',
    ],
    district: 'Phường Tây Hồ',
  },
  {
    keywords: [
      'ho guom',
      'bo ho',
      'pho co',
      'hoan kiem',
      'hang dao',
      'hang ma',
      'hang dieu',
      'ly quoc su',
      'ta hien',
      'trang tien',
      'hang khai',
      'nguyen sieu',
      'to tich',
      'bat dan',
      'hang tre',
    ],
    district: 'Phường Hoàn Kiếm',
  },
  {
    keywords: [
      'cua nam',
      'ngo van so',
      'ly thuong kiet',
      'tran hung dao',
      'hai ba trung',
    ],
    district: 'Phường Cửa Nam',
  },
  {
    keywords: [
      'nghia tan',
      'to hieu',
      'hoang quoc viet',
      'quan hoa',
      'nghia do',
    ],
    district: 'Phường Nghĩa Đô',
  },
  {
    keywords: [
      'cau giay',
      'nguyen khang',
      'dich vong',
      'duy tan',
      'tran thai tong',
      'chua ha',
      'tran quoc hoan',
      'mai dich',
    ],
    district: 'Phường Cầu Giấy',
  },
  {
    keywords: ['yen hoa', 'trung hoa', 'tran duy hung', 'nguyen ngoc vu'],
    district: 'Phường Yên Hòa',
  },
  {
    keywords: [
      'chua lang',
      'huynh thuc khang',
      'lang ha',
      'nguyen chi thanh',
      'duong lang',
    ],
    district: 'Phường Láng',
  },
  {
    keywords: ['dong da', 'thinh quang', 'thai ha', 'chua boc', 'tay son'],
    district: 'Phường Đống Đa',
  },
  {
    keywords: ['o cho dua', 'xa dan', 'hao nam', 'hoang cau'],
    district: 'Phường Ô Chợ Dừa',
  },
  {
    keywords: ['giang vo', 'dao tan', 'kim ma'],
    district: 'Phường Giảng Võ',
  },
  {
    keywords: ['van mieu', 'quoc tu giam', 'linh quang', 'kham thien'],
    district: 'Phường Văn Miếu - Quốc Tử Giám',
  },
  {
    keywords: ['ngoc ha', 'van cao', 'lieu giai', 'doi can'],
    district: 'Phường Ngọc Hà',
  },
  {
    keywords: ['ba dinh', 'phan dinh phung', 'quan thanh', 'hoang dieu'],
    district: 'Phường Ba Đình',
  },
  {
    keywords: ['xuan la', 'xuan dinh'],
    district: 'Phường Xuân Đỉnh',
  },
  {
    keywords: ['bach mai', 'le thanh nghi', 'ta quang buu'],
    district: 'Phường Bạch Mai',
  },
  {
    keywords: ['thanh xuan', 'nguyen trai', 'khuat duy tien', 'le van luong'],
    district: 'Phường Thanh Xuân',
  },
  {
    keywords: ['ha dong', 'mo lao', 'van quan', 'nguyen van loc'],
    district: 'Phường Hà Đông',
  },
  {
    keywords: ['my dinh', 'tu liem', 'me tri', 'ham nghi', 'le duc tho'],
    district: 'Phường Từ Liêm',
  },
  {
    keywords: ['long bien', 'ngoc lam'],
    district: 'Phường Long Biên',
  },
];

function matchDistrictFromText(
  text: string,
  availableDistricts: string[]
): { district: string; matchedPhrase: string } | null {
  const normText = normalizeVietnameseText(text);
  if (!normText) return null;

  for (const d of availableDistricts) {
    const shortName = normalizeVietnameseText(
      d.replace(/^(Phường|Xã)\s+/i, '')
    );
    if (shortName && normText.includes(shortName)) {
      return { district: d, matchedPhrase: shortName };
    }
  }

  for (const entry of HANOI_AREA_ALIASES) {
    for (const kw of entry.keywords) {
      if (normText.includes(kw)) {
        return { district: entry.district, matchedPhrase: kw };
      }
    }
  }

  return null;
}

const SMART_SEARCH_STOP_WORDS = new Set([
  'tim',
  'kiem',
  'quan',
  'cho',
  'dia',
  'diem',
  'o',
  'tai',
  'quanh',
  'khu',
  'vuc',
  'gan',
  'day',
  'toi',
  'ha',
  'noi',
  'hn',
  'gia',
  'duoi',
  'tam',
  'khoang',
  'ngon',
  'dep',
  'noi',
  'tieng',
  'tot',
  'nhat',
  're',
  'di',
  'choi',
  'an',
  'uong',
  'ca',
  'phe',
  'cafe',
  'coffee',
  'tra',
  'vui',
  'va',
  'co',
  'khong',
  'nao',
  'nhe',
]);

function parseSmartSearchRuleBased(
  query: string,
  availableDistricts: string[],
  availableTags: Array<{ slug: string; name: string }> = []
): SmartSearchResult {
  const norm = normalizeVietnameseText(query);
  let category: Category | null = null;
  if (/(ca phe|cafe|coffee|tra sua|tra chanh|matcha)/i.test(norm)) {
    category = 'CAFE';
  } else if (
    /(an uong|quan an|do an|bun|pho|lau|nuong|com|banh mi|chao|mien|oc|an vat)/i.test(
      norm
    )
  ) {
    category = 'FOOD';
  } else if (/(vui choi|giai tri|to hop|photobooth|karaoke|boardgame)/i.test(norm)) {
    category = 'ENTERTAINMENT';
  }

  const districtMatch = matchDistrictFromText(query, availableDistricts);
  const district = districtMatch?.district || null;

  let maxPrice: number | null = null;
  const priceMatch = norm.match(/(?:duoi|tam|khoang)\s*(\d{2,3})\s*k/i);
  if (priceMatch) {
    maxPrice = Number(priceMatch[1]) * 1000;
  }

  let matchedTag: { slug: string; name: string } | null = null;
  for (const t of availableTags) {
    const normTag = normalizeVietnameseText(t.name);
    if (normTag.length >= 2 && norm.includes(normTag)) {
      matchedTag = t;
      break;
    }
  }

  let sort: SmartSearchFilters['sort'] = 'popular';
  if (/(gan day|gan toi|gan nhat)/i.test(norm)) {
    sort = 'nearest';
  } else if (/(ngon|noi tieng|xin|chat luong|tot nhat)/i.test(norm)) {
    sort = 'rating';
  } else if (/(re|sinh vien|binh dan)/i.test(norm)) {
    sort = 'price_asc';
  } else if (/(moi nhat|moi mo)/i.test(norm)) {
    sort = 'newest';
  }

  // Giữ lại từ khóa thực sự còn dư nếu chưa được thể hiện hết qua bộ lọc
  let leftover = norm;
  if (districtMatch?.matchedPhrase) {
    leftover = leftover.replace(districtMatch.matchedPhrase, ' ');
  }
  if (matchedTag) {
    leftover = leftover.replace(normalizeVietnameseText(matchedTag.name), ' ');
  }
  if (priceMatch) {
    leftover = leftover.replace(priceMatch[0], ' ');
  }
  const remainingTokens = leftover
    .split(' ')
    .filter((tok) => tok.length >= 2 && !SMART_SEARCH_STOP_WORDS.has(tok));
  const leftoverQuery =
    remainingTokens.length > 0 ? remainingTokens.join(' ') : null;

  const parts: string[] = [];
  if (category) {
    parts.push(
      category === 'CAFE'
        ? 'Cà phê'
        : category === 'FOOD'
          ? 'Ăn uống'
          : 'Vui chơi'
    );
  }
  if (district) parts.push(district);
  if (matchedTag) parts.push(`#${matchedTag.name}`);
  if (maxPrice) parts.push(`Dưới ${Math.round(maxPrice / 1000)}k`);
  if (leftoverQuery) parts.push(`từ khóa: ${leftoverQuery}`);

  return {
    filters: {
      q: leftoverQuery,
      category,
      district,
      maxPrice,
      tag: matchedTag?.slug || null,
      sort,
    },
    summary: parts.length > 0 ? parts.join(' · ') : `Tìm kiếm "${query}"`,
  };
}

// POST /api/places/smart-search - Parse natural language into Explore filters
router.post(
  '/smart-search',
  aiLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { query } = smartSearchSchema.parse(req.body);
      const [tags, districtRows] = await Promise.all([
        prisma.tag.findMany({ orderBy: { name: 'asc' } }),
        prisma.place.findMany({
          where: { status: PlaceStatus.APPROVED },
          distinct: ['district'],
          select: { district: true },
          orderBy: { district: 'asc' },
        }),
      ]);

      const availableDistricts = districtRows.map((d) => d.district);
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        const fallback = parseSmartSearchRuleBased(
          query,
          availableDistricts,
          tags
        );
        res.json({ ...fallback, engine: 'rule-based' });
        return;
      }

      const prompt = `Bạn là bộ phân tích tìm kiếm thông minh cho nền tảng khám phá địa điểm ăn uống, cà phê, vui chơi tại Hà Nội.
Hãy phân tích câu tìm kiếm tự nhiên của người dùng thành bộ lọc chuẩn để áp dụng vào trang Khám phá.

Danh sách Tag có sẵn (slug: name):
${tags.map((t) => `- ${t.slug}: ${t.name}`).join('\n') || '(chưa có)'}

Danh sách Phường/Xã có sẵn trong DB:
${availableDistricts.join(', ') || 'Phường Hoàn Kiếm, Phường Tây Hồ, Phường Cầu Giấy, Phường Ba Đình, Phường Đống Đa'}

Câu tìm kiếm của người dùng:
"""
${query}
"""

Trả về ĐÚNG 1 JSON object:
{
  "filters": {
    "q": string | null (chỉ giữ từ khóa cốt lõi như tên món "bún chả", "phở", "chụp ảnh"; bỏ các từ nối như "quán", "ngon", "gần", "mở trưa", "ban ngày"; để null nếu đã thể hiện hết qua category/district/tag),
    "category": "CAFE" | "FOOD" | "ENTERTAINMENT" | null,
    "district": string | null (chọn ĐÚNG tên trong danh sách Phường/Xã có sẵn ở trên nếu khớp, VD "Hồ Tây" -> "Phường Tây Hồ", "Hoàn Kiếm" -> "Phường Hoàn Kiếm", nếu không có thì null),
    "maxPrice": number | null (chỉ chọn 50000, 100000, 200000 hoặc số VND cụ thể nếu người dùng nhắc giá),
    "tag": string | null (chọn 1 slug phù hợp nhất từ danh sách Tag ở trên nếu khớp nhu cầu, VD "chụp ảnh đẹp" -> tag sống ảo nếu có, "mở khuya" -> tag mở khuya nếu có; không chắc thì null),
    "sort": "popular" | "rating" | "newest" | "price_asc" | "nearest" | null (chọn "rating" nếu hỏi "ngon", "đẹp", "tốt nhất"; "nearest" nếu hỏi "gần đây/gần tôi"; mặc định null)
  },
  "summary": string (tóm tắt ngắn gọn bằng tiếng Việt những gì đã hiểu, VD: "Ăn uống · Phường Hoàn Kiếm · từ khóa: bún chả")
}`;

      try {
        const { data } = await generateGeminiJson<SmartSearchResult>(apiKey, prompt, 0.1);
        let validDistrict: string | null = null;
        if (data.filters?.district) {
          const matchedExisting = availableDistricts.find(
            (d) => d.toLowerCase() === data.filters.district!.toLowerCase()
          );
          if (matchedExisting) {
            validDistrict = matchedExisting;
          } else if (/^(Phường|Xã)\s+/i.test(data.filters.district)) {
            validDistrict = data.filters.district.trim();
          } else {
            validDistrict =
              matchDistrictFromText(
                data.filters.district,
                availableDistricts
              )?.district || null;
          }
        }
        if (!validDistrict) {
          validDistrict =
            matchDistrictFromText(query, availableDistricts)?.district || null;
        }
        const validTag =
          data.filters?.tag && tags.some((t) => t.slug === data.filters.tag)
            ? data.filters.tag
            : null;

        const finalCategory = data.filters?.category || null;
        const finalSummary =
          data.summary?.trim() ||
          [
            finalCategory === 'CAFE'
              ? 'Cà phê'
              : finalCategory === 'FOOD'
                ? 'Ăn uống'
                : finalCategory === 'ENTERTAINMENT'
                  ? 'Vui chơi'
                  : null,
            validDistrict,
            data.filters?.q ? `từ khóa: ${data.filters.q}` : null,
          ]
            .filter(Boolean)
            .join(' · ') ||
          `Tìm thông minh: "${query}"`;

        res.json({
          filters: {
            q: data.filters?.q || null,
            category: finalCategory,
            district: validDistrict,
            maxPrice:
              typeof data.filters?.maxPrice === 'number' &&
              data.filters.maxPrice > 0
                ? data.filters.maxPrice
                : null,
            tag: validTag,
            sort: data.filters?.sort || null,
          },
          summary:
            validDistrict &&
            !finalSummary.toLowerCase().includes(validDistrict.toLowerCase())
              ? `${finalSummary} · ${validDistrict}`
              : finalSummary,
          engine: 'gemini',
        });
      } catch {
        const fallback = parseSmartSearchRuleBased(
          query,
          availableDistricts,
          tags
        );
        res.json({ ...fallback, engine: 'rule-based' });
      }
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/places/:slug/similar - Gợi ý các quán cùng vibe (chung hashtag hoặc cùng loại hình)
router.get(
  '/:slug/similar',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = String(req.params.slug);
      const current = await prisma.place.findUnique({
        where: { slug },
        include: { tags: { include: { tag: true } } },
      });

      if (!current) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm này.' });
        return;
      }

      const currentTagIds = new Set(current.tags.map((t) => t.tagId));

      const candidates = await prisma.place.findMany({
        where: {
          id: { not: current.id },
          status: PlaceStatus.APPROVED,
        },
        take: 36,
        orderBy: [{ avgRating: 'desc' }, { reviewCount: 'desc' }],
        include: {
          tags: { include: { tag: true } },
          branches: { orderBy: { sortOrder: 'asc' } },
        },
      });

      const scored = candidates
        .map((place) => {
          const sharedTags = place.tags
            .map((pt) => pt.tag)
            .filter((tag) => currentTagIds.has(tag.id));
          const sameCategory = place.category === current.category;
          const score = sharedTags.length * 10 + (sameCategory ? 3 : 0);
          const matchedVibe =
            sharedTags.length > 0
              ? `Cùng vibe ${sharedTags[0].name.toLowerCase()}`
              : sameCategory
                ? 'Cùng phong cách'
                : 'Gợi ý cho bạn';

          return {
            place: {
              ...place,
              tags: place.tags.map((pt) => pt.tag),
              matchedVibe,
            },
            score,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map((x) => x.place);

      res.json({ items: scored });
    } catch (err) {
      next(err);
    }
  }
);

const checkDuplicateSchema = z.object({
  name: z.string().trim().max(150).optional(),
  addresses: z.array(z.string().trim().max(300)).optional(),
  excludePlaceId: z.string().optional(),
  items: z
    .array(
      z.object({
        name: z.string().trim().max(150),
        addresses: z.array(z.string().trim().max(300)),
      })
    )
    .max(200)
    .optional(),
});

// POST /api/places/check-duplicate (Public/Admin)
router.post(
  '/check-duplicate',
  optionalAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const payload = checkDuplicateSchema.parse(req.body);
      const existingPlaces = await prisma.place.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
          address: true,
          district: true,
          branches: {
            select: {
              name: true,
              address: true,
              district: true,
            },
          },
        },
      });

      if (payload.items) {
        const results = payload.items.map((item) => ({
          matches: findDuplicateMatches(
            item.name,
            item.addresses,
            existingPlaces
          ),
        }));
        res.json({ results });
        return;
      }

      const matches = findDuplicateMatches(
        payload.name || '',
        payload.addresses || [],
        existingPlaces,
        payload.excludePlaceId
      );
      res.json({ matches });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/places/my - Danh sách quán do người dùng hiện tại đã góp
router.get(
  '/my',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const places = await prisma.place.findMany({
        where: { createdById: req.user!.userId },
        orderBy: { createdAt: 'desc' },
        include: {
          tags: { include: { tag: true } },
          branches: { orderBy: { sortOrder: 'asc' } },
        },
      });

      res.json({
        items: places.map((p) => ({
          ...p,
          tags: p.tags.map((pt) => pt.tag),
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/places/combo?district=&maxPrice= - Gợi ý lịch trình Ăn -> Cà phê -> Vui chơi gần nhau
router.get(
  '/combo',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { district, maxPrice } = req.query as Record<string, string | undefined>;
      const maxBudget = maxPrice ? Number(maxPrice) : NaN;
      const normDist = district?.trim() ? normalizeVietnamese(district.trim()) : '';

      const allApproved = await prisma.place.findMany({
        where: { status: PlaceStatus.APPROVED },
        include: {
          tags: { include: { tag: true } },
          branches: { orderBy: { sortOrder: 'asc' } },
        },
      });

      let pool = allApproved.map((p) => ({
        ...p,
        tags: p.tags.map((pt) => pt.tag),
      }));

      if (!Number.isNaN(maxBudget) && maxBudget > 0) {
        const filtered = pool.filter(
          (p) => p.priceMin == null || p.priceMin <= maxBudget
        );
        if (filtered.length >= 2) pool = filtered;
      }

      if (normDist) {
        const inDist = pool.filter(
          (p) =>
            normalizeVietnamese(p.district) === normDist ||
            p.branches.some((b) => normalizeVietnamese(b.district) === normDist)
        );
        if (inDist.length >= 2) {
          pool = inDist;
        } else if (inDist.length === 1) {
          const anchor = inDist[0];
          const nearby = pool.filter((p) => {
            if (p.id === anchor.id) return true;
            if (
              anchor.latitude == null ||
              anchor.longitude == null ||
              p.latitude == null ||
              p.longitude == null
            ) {
              return false;
            }
            return (
              haversineDistanceKm(
                anchor.latitude,
                anchor.longitude,
                p.latitude,
                p.longitude
              ) <= 3
            );
          });
          if (nearby.length >= 2) pool = nearby;
        }
      }

      const pickRandom = <T,>(arr: T[]): T | null =>
        arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : null;

      const foodList = pool.filter((p) => p.category === Category.FOOD);
      const cafeList = pool.filter((p) => p.category === Category.CAFE);
      const entList = pool.filter((p) => p.category === Category.ENTERTAINMENT);

      const distBetween = (
        a: { latitude: number | null; longitude: number | null },
        b: { latitude: number | null; longitude: number | null }
      ) => {
        if (
          a.latitude == null ||
          a.longitude == null ||
          b.latitude == null ||
          b.longitude == null
        ) {
          return null;
        }
        return haversineDistanceKm(
          a.latitude,
          a.longitude,
          b.latitude,
          b.longitude
        );
      };

      const selected: Array<(typeof pool)[number] & { distanceKm: number | null }> = [];
      const first = pickRandom(foodList) || pickRandom(cafeList) || pickRandom(pool);

      if (first) {
        selected.push({ ...first, distanceKm: 0 });

        const pickNear = (candidates: typeof pool) => {
          const rest = candidates.filter(
            (c) => !selected.some((s) => s.id === c.id)
          );
          if (rest.length === 0) return null;
          const withDist = rest.map((c) => ({
            place: c,
            dist: distBetween(first, c),
          }));
          const near = withDist.filter((x) => x.dist !== null && x.dist <= 2.5);
          if (near.length > 0) {
            const chosen = pickRandom(near)!;
            return { ...chosen.place, distanceKm: chosen.dist };
          }
          const sameDistrict = withDist.filter(
            (x) =>
              normalizeVietnamese(x.place.district) ===
              normalizeVietnamese(first.district)
          );
          if (sameDistrict.length > 0) {
            const chosen = pickRandom(sameDistrict)!;
            return { ...chosen.place, distanceKm: chosen.dist };
          }
          const chosen = pickRandom(withDist)!;
          return { ...chosen.place, distanceKm: chosen.dist };
        };

        if (first.category !== Category.CAFE) {
          const cafe = pickNear(cafeList);
          if (cafe) selected.push(cafe);
        } else {
          const food = pickNear(foodList);
          if (food) selected.unshift(food);
        }

        const ent = pickNear(entList);
        if (ent && (ent.distanceKm == null || ent.distanceKm <= 3.5)) {
          selected.push(ent);
        }
      }

      const totalMin = selected.reduce((sum, p) => sum + (p.priceMin ?? 0), 0);
      const totalMax = selected.reduce(
        (sum, p) => sum + (p.priceMax ?? p.priceMin ?? 0),
        0
      );

      res.json({
        items: selected,
        totalMin,
        totalMax,
        anchorDistrict: first?.district ?? (district || ''),
      });
    } catch (err) {
      next(err);
    }
  }
);

const reportPlaceSchema = z.object({
  reason: z.nativeEnum(ReportReason),
  details: z.string().trim().max(500).optional(),
});

// POST /api/places/:id/report - Báo lỗi thông tin quán
router.post(
  '/:id/report',
  optionalAuth,
  placeCreateLimiter,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const data = reportPlaceSchema.parse(req.body);

      const exists = await prisma.place.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!exists) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm.' });
        return;
      }

      const report = await prisma.placeReport.create({
        data: {
          placeId: id,
          userId: req.user?.userId ?? null,
          reason: data.reason,
          details: data.details ?? '',
        },
      });

      res.status(201).json({
        report,
        message: 'Cảm ơn bạn đã báo lỗi! Admin sẽ kiểm tra và cập nhật sớm.',
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/places/:slug
router.get(
  '/:slug',
  optionalAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const slug = String(req.params.slug);
      const place = await prisma.place.findUnique({
        where: { slug },
        include: {
          tags: { include: { tag: true } },
          branches: { orderBy: { sortOrder: 'asc' } },
          reviews: {
            orderBy: { createdAt: 'desc' },
            take: 30,
            include: {
              user: {
                select: { id: true, name: true, avatarUrl: true },
              },
            },
          },
        },
      });

      if (
        !place ||
        (place.status !== PlaceStatus.APPROVED &&
          req.user?.role !== Role.ADMIN)
      ) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm này.' });
        return;
      }

      if (place.status === PlaceStatus.APPROVED) {
        // Tăng lượt xem không chặn response
        void prisma.place
          .update({
            where: { id: place.id },
            data: { viewCount: { increment: 1 } },
          })
          .catch(() => {});
      }

      res.json({
        ...place,
        viewCount:
          place.status === PlaceStatus.APPROVED
            ? place.viewCount + 1
            : place.viewCount,
        tags: place.tags.map((pt) => pt.tag),
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/places (Cho phép cả khách/người dùng đăng bài & admin)
router.post(
  '/',
  optionalAuth,
  placeCreateLimiter,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { tagSlugs, tagNames, branches, ...fields } = placeBodySchema.parse(
        req.body
      );

      let finalSlug = fields.slug;
      const existing = await prisma.place.findUnique({
        where: { slug: finalSlug },
      });
      if (existing) {
        if (req.user?.role === 'ADMIN') {
          res.status(409).json({ message: 'Slug địa điểm đã tồn tại.' });
          return;
        }
        finalSlug = `${finalSlug}-${Math.random().toString(36).slice(2, 6)}`;
      }

      const normalizedBranches =
        branches && branches.length > 0
          ? branches.map((b, idx) => ({
              name: b.name,
              district: b.district,
              address: b.address,
              latitude: b.latitude ?? null,
              longitude: b.longitude ?? null,
              phone: b.phone || null,
              openTime: b.openTime || null,
              closeTime: b.closeTime || null,
              openingSlots: b.openingSlots || null,
              sortOrder: idx,
            }))
          : [
              {
                name: 'Cơ sở chính',
                district: fields.district,
                address: fields.address,
                latitude: fields.latitude ?? null,
                longitude: fields.longitude ?? null,
                phone: fields.phone || null,
                openTime: fields.openTime || null,
                closeTime: fields.closeTime || null,
                openingSlots: fields.openingSlots || null,
                sortOrder: 0,
              },
            ];

      const primaryBranch = normalizedBranches[0];

      const created = await prisma.$transaction(async (tx) => {
        const tagIds = await resolveTagIds(tx, tagSlugs, tagNames);
        return tx.place.create({
          data: {
            ...fields,
            slug: finalSlug,
            status: req.user ? PlaceStatus.APPROVED : PlaceStatus.PENDING,
            createdById: req.user?.userId ?? null,
            district: primaryBranch.district,
            address: primaryBranch.address,
            latitude: primaryBranch.latitude,
            longitude: primaryBranch.longitude,
            phone: primaryBranch.phone,
            openTime: primaryBranch.openTime,
            closeTime: primaryBranch.closeTime,
            openingSlots: primaryBranch.openingSlots,
            tags: {
              create: tagIds.map((tagId) => ({ tagId })),
            },
            branches: {
              create: normalizedBranches,
            },
          },
          include: {
            tags: { include: { tag: true } },
            branches: { orderBy: { sortOrder: 'asc' } },
          },
        });
      });

      res.status(201).json({
        ...created,
        tags: created.tags.map((pt) => pt.tag),
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/places/:id/approve (Admin)
router.patch(
  '/:id/approve',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.place.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm.' });
        return;
      }

      const updated = await prisma.place.update({
        where: { id },
        data: { status: PlaceStatus.APPROVED },
        include: {
          tags: { include: { tag: true } },
          branches: { orderBy: { sortOrder: 'asc' } },
        },
      });

      res.json({
        ...updated,
        tags: updated.tags.map((pt) => pt.tag),
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/places/:id (Admin hoặc chủ bài viết đã đăng nhập)
router.patch(
  '/:id',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { tagSlugs, tagNames, branches, ...fields } = placeBodySchema
        .partial()
        .parse(req.body);

      const existing = await prisma.place.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm.' });
        return;
      }

      const isAdmin = req.user?.role === Role.ADMIN;
      const isOwner = Boolean(
        existing.createdById && existing.createdById === req.user?.userId
      );
      if (!isAdmin && !isOwner) {
        res.status(403).json({
          message: 'Bạn chỉ có thể chỉnh sửa bài địa điểm do chính mình đăng.',
        });
        return;
      }

      if (!isAdmin) {
        delete fields.slug;
      }

      const primaryBranch =
        branches && branches.length > 0 ? branches[0] : undefined;

      const updated = await prisma.$transaction(async (tx) => {
        if (tagSlugs !== undefined || tagNames !== undefined) {
          await tx.placeTag.deleteMany({ where: { placeId: id } });
          const tagIds = await resolveTagIds(tx, tagSlugs, tagNames);
          if (tagIds.length > 0) {
            await tx.placeTag.createMany({
              data: tagIds.map((tagId) => ({ placeId: id, tagId })),
            });
          }
        }

        if (branches !== undefined) {
          await tx.placeBranch.deleteMany({ where: { placeId: id } });
          if (branches.length > 0) {
            await tx.placeBranch.createMany({
              data: branches.map((b, idx) => ({
                placeId: id,
                name: b.name,
                district: b.district,
                address: b.address,
                latitude: b.latitude ?? null,
                longitude: b.longitude ?? null,
                phone: b.phone || null,
                openTime: b.openTime || null,
                closeTime: b.closeTime || null,
                openingSlots: b.openingSlots || null,
                sortOrder: idx,
              })),
            });
          }
        }

        return tx.place.update({
          where: { id },
          data: {
            ...fields,
            ...(primaryBranch
              ? {
                  district: primaryBranch.district,
                  address: primaryBranch.address,
                  latitude: primaryBranch.latitude ?? null,
                  longitude: primaryBranch.longitude ?? null,
                  phone: primaryBranch.phone || null,
                  openTime: primaryBranch.openTime || null,
                  closeTime: primaryBranch.closeTime || null,
                  openingSlots: primaryBranch.openingSlots || null,
                }
              : {}),
          },
          include: {
            tags: { include: { tag: true } },
            branches: { orderBy: { sortOrder: 'asc' } },
          },
        });
      });

      // Dọn dẹp các ảnh Cloudinary đã bị gỡ khỏi cả images và menuImages
      const previousUrls = new Set([...existing.images, ...existing.menuImages]);
      const nextUrls = new Set([...updated.images, ...updated.menuImages]);
      const removedUrls = [...previousUrls].filter((url) => !nextUrls.has(url));
      if (removedUrls.length > 0) {
        await Promise.allSettled(
          removedUrls.map((url) => deleteCloudinaryByUrl(url))
        );
      }

      res.json({
        ...updated,
        tags: updated.tags.map((pt) => pt.tag),
      });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/places/:id (Admin)
router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.place.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm.' });
        return;
      }

      await prisma.place.delete({ where: { id } });

      // Dọn dẹp ảnh trên Cloudinary khi xóa địa điểm
      const allImages = [...existing.images, ...existing.menuImages];
      if (allImages.length > 0) {
        await Promise.allSettled(
          allImages.map((url) => deleteCloudinaryByUrl(url))
        );
      }

      res.json({ message: 'Đã xóa địa điểm thành công.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
