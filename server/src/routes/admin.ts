import { Router, Response, NextFunction } from 'express';
import { Category, PlaceStatus, ReportStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAdmin, requireAuth } from '../middlewares/auth';
import { getAvailableFlashModels } from '../utils/gemini';

const router = Router();

router.use(requireAuth, requireAdmin);

const updateRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

const parseCaptionSchema = z.object({
  caption: z.string().trim().min(5, 'Vui lòng dán nội dung caption dài hơn.'),
});

interface ParsedBranchDraft {
  name: string;
  district: string;
  address: string;
  phone: string;
  openTime: string;
  closeTime: string;
  openingSlots: string;
}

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
  openingSlots: string;
  phone: string;
  description: string;
  sourceUrl: string;
  branches: ParsedBranchDraft[];
}

function inferCategoryFromText(text: string): Category {
  if (/(phở|bún|cháo|lẩu|nướng|cơm|bánh|ăn|nhà hàng|quán ăn|ốc|nộm|xôi|hủ tiếu)/i.test(text)) {
    return Category.FOOD;
  }
  if (/(workshop|triển lãm|vui chơi|xem phim|bảo tàng|tổ hợp|boardgame|karaoke|bi-a|billiard)/i.test(text)) {
    return Category.ENTERTAINMENT;
  }
  return Category.CAFE;
}

function extractPlaceNameFromMapsUrl(url: string): string | null {
  const match = url.match(/\/maps\/place\/([^/@?#]+)/i);
  if (!match?.[1]) return null;
  try {
    const decoded = decodeURIComponent(match[1].replace(/\+/g, ' ')).trim();
    // Bỏ qua nếu đoạn /place/ chỉ là tọa độ (VD: 21°00'37.7"N ...)
    if (!decoded || /^\d+°/.test(decoded)) return null;
    return decoded;
  } catch {
    return null;
  }
}

async function reverseGeocodePlace(
  lat: number,
  lng: number
): Promise<{ address?: string; districtHint?: string }> {
  try {
    const arcUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&location=${encodeURIComponent(
      lng
    )},${encodeURIComponent(lat)}`;
    const arcRes = await fetch(arcUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (arcRes.ok) {
      const arcData = (await arcRes.json()) as {
        address?: {
          LongLabel?: string;
          ShortLabel?: string;
          Address?: string;
          Neighborhood?: string;
          District?: string;
          City?: string;
        };
      };
      const a = arcData.address;
      if (a) {
        const parts = [
          a.Address || a.ShortLabel,
          a.Neighborhood || a.District,
          a.City,
        ].filter((p, i, arr) => Boolean(p) && arr.indexOf(p) === i);
        return {
          address: parts.join(', ') || a.LongLabel || undefined,
          districtHint: a.Neighborhood || a.District || undefined,
        };
      }
    }
  } catch {
    // Fallback sang Nominatim bên dưới
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&accept-language=vi`;
    const nomRes = await fetch(nomUrl, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'GapTyKhongApp/1.0',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (nomRes.ok) {
      const data = (await nomRes.json()) as {
        display_name?: string;
        address?: {
          house_number?: string;
          road?: string;
          quarter?: string;
          suburb?: string;
          neighbourhood?: string;
          city_district?: string;
          county?: string;
          city?: string;
        };
      };
      const a = data.address;
      if (a) {
        const street = [a.house_number, a.road].filter(Boolean).join(' ').trim();
        const ward = a.quarter || a.suburb || a.neighbourhood || '';
        const dist = a.city_district || a.county || '';
        const parts = [street, ward, dist, a.city].filter(
          (p, i, arr) => Boolean(p) && arr.indexOf(p) === i
        );
        return {
          address: parts.join(', ') || data.display_name || undefined,
          districtHint: ward || dist || undefined,
        };
      }
    }
  } catch {
    // Bỏ qua nếu cả 2 dịch vụ reverse geocode lỗi
  }

  return {};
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

function cleanAddressText(raw: string): string {
  return raw
    .replace(/^(?:📍|🗺️|🏠)?\s*(?:cs|cơ sở|chi nhánh|cn)\s*\d*\s*[:.-]?\s*/i, '')
    .replace(/^(📍|địa chỉ|đ\/c|add)\s*:?\s*/i, '')
    .replace(/\s+\d{5,6}(?=\s*,|\s*$)/g, '')
    .replace(/,\s*(Việt Nam|Vietnam)\s*$/i, '')
    .trim();
}

function inferDistrictFromAddress(address: string): string {
  const wardBeforeHanoi = address.match(/,\s*([^,]+?)\s*,\s*Hà Nội\b/i);
  if (wardBeforeHanoi?.[1]) {
    const rawWard = wardBeforeHanoi[1].trim();
    if (/^(Phường|Xã)\s+/i.test(rawWard)) {
      return rawWard;
    }
    if (!/^(Quận|Huyện|Thị xã)\s+/i.test(rawWard)) {
      return `Phường ${rawWard}`;
    }
  }
  return 'Phường Hoàn Kiếm';
}

function parseCaptionRuleBased(caption: string): ParsedPlaceDraft {
  const lines = caption
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const urlMatch = caption.match(/https?:\/\/[^\s]+/i);
  const branchLines = lines.filter((l) =>
    /^(?:📍|🗺️|🏠)?\s*(?:cs|cơ sở|chi nhánh|cn)\s*\d*\s*[:.-]/i.test(l)
  );
  const explicitAddressLines = lines.filter((l) =>
    /^(?:📍|địa chỉ|đ\/c|add)\s*:?/i.test(l)
  );
  const streetLines = lines.filter((l) =>
    /(phố|đường|ngõ|ngách|\bP\.\s*[A-ZÀ-Ỹ]|\b\d+\s+[A-ZÀ-Ỹ])/i.test(l)
  );

  const candidateAddressLines =
    branchLines.length > 0
      ? branchLines
      : explicitAddressLines.length > 0
        ? explicitAddressLines
        : streetLines.slice(0, 1);

  const streetMatch = caption.match(
    /\b\d+[A-Za-zÀ-ỹ0-9/]*\s+(?:[A-ZÀ-Ỹa-zà-ỹ]+\s+){1,4}(?=(?:lẩu|nướng|cà phê|cafe|trà|phở|bún|quán|,|\.|\n|$))/i
  );

  const primaryAddressLine = candidateAddressLines[0] || '';
  const address = primaryAddressLine
    ? cleanAddressText(primaryAddressLine)
    : streetMatch
      ? streetMatch[0].trim()
      : '';

  const district = inferDistrictFromAddress(address);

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

  const timeMatches = [
    ...caption.matchAll(
      /(\d{1,2}[:h]\d{0,2})\s*[-–~đến]+\s*(\d{1,2}[:h]\d{0,2})/gi
    ),
  ];
  const normalizeTime = (t?: string) => {
    if (!t) return '';
    const cleaned = t.toLowerCase().replace('h', ':');
    const [h, m] = cleaned.split(':');
    return `${h.padStart(2, '0')}:${(m || '00').padStart(2, '0')}`;
  };
  const normalizedSlots = timeMatches
    .map((m) => `${normalizeTime(m[1])}-${normalizeTime(m[2])}`)
    .filter((s) => s.length >= 9);
  const is24h = /(24h|24\/24|24\/7|mở\s*24\s*giờ)/i.test(caption);
  const firstOpen = is24h
    ? '00:00'
    : timeMatches[0]
      ? normalizeTime(timeMatches[0][1])
      : '07:30';
  const firstClose = is24h
    ? '00:00'
    : timeMatches[0]
      ? normalizeTime(timeMatches[0][2])
      : '22:30';
  const openingSlots =
    !is24h && normalizedSlots.length > 1 ? normalizedSlots.join(', ') : '';

  const kPrices = [...caption.matchAll(/(\d{2,3})\s*(k|cành|nghìn)/gi)].map(
    (m) => Number(m[1]) * 1000
  );
  const vndPrices = [
    ...caption.matchAll(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:đ|vnd)?/gi),
  ].map((m) => Number(m[1].replace(/[.,]/g, '')));
  const priceMatches = [...kPrices, ...vndPrices].filter(
    (n) => !Number.isNaN(n) && n >= 5000 && n <= 10000000
  );
  const priceMin = priceMatches.length > 0 ? Math.min(...priceMatches) : 35000;
  const priceMax = priceMatches.length > 0 ? Math.max(...priceMatches) : 80000;

  const phoneMatch = caption.match(/(?:\+84|0)(?:[\s.-]?\d){8,10}/);
  const phone = phoneMatch ? phoneMatch[0].replace(/\s+/g, ' ').trim() : '';

  const category = inferCategoryFromText(caption);

  const parsedBranches: ParsedBranchDraft[] =
    candidateAddressLines.length > 1
      ? candidateAddressLines.map((line, idx) => {
          const labelMatch = line.match(
            /^(?:📍|🗺️|🏠)?\s*((?:cs|cơ sở|chi nhánh|cn)\s*\d+)/i
          );
          const linePhoneMatch = line.match(/(?:\+84|0)(?:[\s.-]?\d){8,10}/);
          const cleaned = cleanAddressText(
            linePhoneMatch ? line.replace(linePhoneMatch[0], '') : line
          ).replace(/[-–,;:\s]+$/, '');
          return {
            name: labelMatch?.[1]
              ? labelMatch[1].replace(/^cs/i, 'Cơ sở').trim()
              : `Cơ sở ${idx + 1}`,
            district: inferDistrictFromAddress(cleaned),
            address: cleaned,
            phone: linePhoneMatch
              ? linePhoneMatch[0].replace(/\s+/g, ' ').trim()
              : phone,
            openTime: firstOpen || '07:30',
            closeTime: firstClose || '22:30',
            openingSlots,
          };
        })
      : [
          {
            name: 'Cơ sở chính',
            district,
            address,
            phone,
            openTime: firstOpen || '07:30',
            closeTime: firstClose || '22:30',
            openingSlots,
          },
        ];

  return {
    name: rawName,
    slug: toSlug(rawName) || `dia-diem-${Date.now()}`,
    category,
    district,
    address,
    priceMin,
    priceMax,
    openTime: firstOpen || '07:30',
    closeTime: firstClose || '22:30',
    openingSlots,
    phone,
    description: caption.replace(/#\S+/g, '').trim().slice(0, 1000),
    sourceUrl: urlMatch ? urlMatch[0] : '',
    branches: parsedBranches,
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
- "district": string (tên phường/xã mới tại Hà Nội dựa theo địa chỉ, luôn có tiền tố "Phường " hoặc "Xã ", VD: thấy "Giảng Võ" -> "Phường Giảng Võ", "Đào Tấn" -> "Phường Giảng Võ", "Hoàn Kiếm" -> "Phường Hoàn Kiếm")
- "address": string (CHỈ ghi địa chỉ số nhà, tên đường/phố, phường, Hà Nội; KHÔNG ghi tên quán vào trường này; VD: "50 P. Đào Tấn, Giảng Võ, Hà Nội")
- "priceMin": number (giá thấp nhất bằng VND, VD: 35000; ước lượng nếu không ghi rõ)
- "priceMax": number (giá cao nhất bằng VND, VD: 150000)
- "openTime": string (định dạng HH:mm, VD: "18:00")
- "closeTime": string (định dạng HH:mm, VD: "05:00")
- "openingSlots": string (nếu quán mở nhiều ca trong ngày, ghi dạng "10:30-14:00, 17:30-22:30", nếu chỉ 1 ca thì để "")
- "phone": string (số điện thoại/hotline nếu có, VD: "+84 357 431 668" hoặc "0912345678", không có để "")
- "description": string (mô tả ngắn gọn, hấp dẫn 2-3 câu bằng tiếng Việt, bỏ hashtag rác)
- "sourceUrl": string (URL Facebook/TikTok/Threads nếu có trong caption, không có để "")
- "branches": array các cơ sở nếu quán có nhiều địa chỉ (mỗi phần tử gồm: { "name": "Cơ sở 1...", "district": "Phường ...", "address": "...", "phone": "...", "openTime": "HH:mm", "closeTime": "HH:mm", "openingSlots": "..." }); nếu chỉ có 1 địa chỉ thì trả về mảng 1 phần tử "Cơ sở chính".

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
        const resolvedName = parsedJson.name?.trim() || fallback.name;
        const aiAddress = parsedJson.address?.trim();
        const isInvalidAiAddress =
          !aiAddress ||
          aiAddress.toLowerCase() === resolvedName.toLowerCase();

        const resolvedBranches: ParsedBranchDraft[] =
          Array.isArray(parsedJson.branches) && parsedJson.branches.length > 0
            ? parsedJson.branches
                .filter(
                  (b) =>
                    b &&
                    typeof b.address === 'string' &&
                    b.address.trim() &&
                    b.address.trim().toLowerCase() !==
                      resolvedName.toLowerCase()
                )
                .map((b, idx) => ({
                  name: b.name?.trim() || `Cơ sở ${idx + 1}`,
                  district:
                    b.district?.trim() ||
                    inferDistrictFromAddress(b.address.trim()),
                  address: b.address.trim(),
                  phone: b.phone?.trim() ?? fallback.phone,
                  openTime: b.openTime || fallback.openTime,
                  closeTime: b.closeTime || fallback.closeTime,
                  openingSlots: b.openingSlots ?? fallback.openingSlots,
                }))
            : [];

        const finalBranches =
          resolvedBranches.length > 0 ? resolvedBranches : fallback.branches;

        const merged: ParsedPlaceDraft = {
          name: resolvedName,
          slug: parsedJson.slug ? toSlug(parsedJson.slug) : fallback.slug,
          category:
            parsedJson.category &&
            Object.values(Category).includes(parsedJson.category)
              ? parsedJson.category
              : fallback.category,
          district:
            finalBranches[0]?.district ||
            ((!isInvalidAiAddress && parsedJson.district?.trim()) ||
              fallback.district),
          address:
            finalBranches[0]?.address ||
            (isInvalidAiAddress ? fallback.address : aiAddress),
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
          openingSlots: parsedJson.openingSlots ?? fallback.openingSlots,
          phone: parsedJson.phone ?? fallback.phone,
          description: parsedJson.description || fallback.description,
          sourceUrl: parsedJson.sourceUrl ?? fallback.sourceUrl,
          branches: finalBranches,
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

// POST /api/admin/resolve-map-link - Giải nén link rút gọn Google Maps (maps.app.goo.gl)
router.post(
  '/resolve-map-link',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { url } = z.object({ url: z.string().url() }).parse(req.body);
      const response = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
      });
      const finalUrl = response.url || url;
      const html = await response.text().catch(() => '');
      const combined = `${finalUrl}\n${html}`;

      const match3d4d = combined.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
      const matchAt = combined.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      const match = match3d4d || matchAt;

      if (!match) {
        res.status(400).json({
          message: 'Không tìm thấy tọa độ trong link Google Maps này.',
        });
        return;
      }

      const latitude = Number(Number(match[1]).toFixed(6));
      const longitude = Number(Number(match[2]).toFixed(6));
      const extractedName = extractPlaceNameFromMapsUrl(finalUrl);
      const geo = await reverseGeocodePlace(latitude, longitude);

      res.json({
        latitude,
        longitude,
        resolvedUrl: finalUrl,
        name: extractedName || undefined,
        slug: extractedName ? toSlug(extractedName) : undefined,
        category: extractedName ? inferCategoryFromText(extractedName) : undefined,
        address: geo.address,
        districtHint: geo.districtHint,
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/pending-places
router.get(
  '/pending-places',
  async (_req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const places = await prisma.place.findMany({
        where: { status: 'PENDING' },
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

const bulkPlaceIdsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
});

// POST /api/admin/places/bulk-approve
router.post(
  '/places/bulk-approve',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { ids } = bulkPlaceIdsSchema.parse(req.body);
      const result = await prisma.place.updateMany({
        where: { id: { in: ids } },
        data: { status: PlaceStatus.APPROVED },
      });
      res.json({
        count: result.count,
        message: `Đã duyệt ${result.count} địa điểm.`,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/admin/places/bulk-delete
router.post(
  '/places/bulk-delete',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { ids } = bulkPlaceIdsSchema.parse(req.body);
      const result = await prisma.place.deleteMany({
        where: { id: { in: ids } },
      });
      res.json({
        count: result.count,
        message: `Đã xóa ${result.count} địa điểm.`,
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/reports?status=OPEN|RESOLVED|ALL
router.get(
  '/reports',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const statusParam = String(req.query.status || 'ALL').toUpperCase();
      const where =
        statusParam === 'OPEN' || statusParam === 'RESOLVED'
          ? { status: statusParam as ReportStatus }
          : undefined;

      const items = await prisma.placeReport.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        include: {
          place: {
            select: {
              id: true,
              name: true,
              slug: true,
              district: true,
              address: true,
            },
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      const openCount = await prisma.placeReport.count({
        where: { status: ReportStatus.OPEN },
      });

      res.json({ items, openCount });
    } catch (err) {
      next(err);
    }
  }
);

const updateReportStatusSchema = z.object({
  status: z.nativeEnum(ReportStatus),
});

// PATCH /api/admin/reports/:id
router.patch(
  '/reports/:id',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { status } = updateReportStatusSchema.parse(req.body);

      const updated = await prisma.placeReport.update({
        where: { id },
        data: {
          status,
          resolvedAt: status === ReportStatus.RESOLVED ? new Date() : null,
        },
      });

      res.json({ report: updated });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/admin/reports/:id
router.delete(
  '/reports/:id',
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      await prisma.placeReport.delete({ where: { id } });
      res.json({ message: 'Đã xóa báo lỗi.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
