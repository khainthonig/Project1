import { Router, Request, Response, NextFunction } from 'express';
import { Category, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAdmin, requireAuth } from '../middlewares/auth';
import { deleteCloudinaryByUrl } from './upload';

const router = Router();

function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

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
  images: z.array(z.string().url()).default([]),
  sourceUrl: z.string().trim().url().optional().or(z.literal('')),
  tagSlugs: z.array(z.string().trim()).optional(),
});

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
      sort = 'popular',
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
    const skip = (pageNum - 1) * limitNum;

    const userLat = lat !== undefined && lat !== '' ? Number(lat) : NaN;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : NaN;
    const hasUserCoords = !Number.isNaN(userLat) && !Number.isNaN(userLng);
    const maxRadius =
      radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : NaN;

    const where: Prisma.PlaceWhereInput = {};

    if (q && q.trim()) {
      const keyword = q.trim();
      where.OR = [
        { name: { contains: keyword, mode: 'insensitive' } },
        { description: { contains: keyword, mode: 'insensitive' } },
        { address: { contains: keyword, mode: 'insensitive' } },
        { district: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    if (category && Object.values(Category).includes(category as Category)) {
      where.category = category as Category;
    }

    if (district && district.trim()) {
      where.district = { equals: district.trim(), mode: 'insensitive' };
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
      { avgRating: 'desc' },
    ];
    if (sort === 'rating') {
      orderBy = [{ avgRating: 'desc' }, { reviewCount: 'desc' }];
    } else if (sort === 'newest') {
      orderBy = [{ createdAt: 'desc' }];
    } else if (sort === 'price_asc') {
      orderBy = [{ priceMin: 'asc' }];
    }

    if (hasUserCoords && (sort === 'nearest' || !Number.isNaN(maxRadius))) {
      const allMatching = await prisma.place.findMany({
        where,
        orderBy,
        include: {
          tags: {
            include: { tag: true },
          },
        },
      });

      let enriched = allMatching.map((place) => {
        const distanceKm =
          place.latitude != null && place.longitude != null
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

      if (!Number.isNaN(maxRadius) && maxRadius > 0) {
        enriched = enriched.filter(
          (p) => p.distanceKm !== null && p.distanceKm <= maxRadius
        );
      }

      if (sort === 'nearest') {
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
      prisma.place.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
        include: {
          tags: {
            include: { tag: true },
          },
        },
      }),
      prisma.place.count({ where }),
    ]);

    const formatted = items.map((place) => ({
      ...place,
      distanceKm:
        hasUserCoords && place.latitude != null && place.longitude != null
          ? Math.round(
              haversineDistanceKm(
                userLat,
                userLng,
                place.latitude,
                place.longitude
              ) * 100
            ) / 100
          : null,
      tags: place.tags.map((pt) => pt.tag),
    }));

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
      const [tags, districtRows] = await Promise.all([
        prisma.tag.findMany({ orderBy: { name: 'asc' } }),
        prisma.place.findMany({
          distinct: ['district'],
          select: { district: true },
          orderBy: { district: 'asc' },
        }),
      ]);

      res.json({
        tags,
        districts: districtRows.map((row) => row.district),
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/places/:slug
router.get('/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = String(req.params.slug);
    const place = await prisma.place.findUnique({
      where: { slug },
      include: {
        tags: { include: { tag: true } },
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

    if (!place) {
      res.status(404).json({ message: 'Không tìm thấy địa điểm này.' });
      return;
    }

    res.json({
      ...place,
      tags: place.tags.map((pt) => pt.tag),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/places (Admin)
router.post(
  '/',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { tagSlugs, ...fields } = placeBodySchema.parse(req.body);

      const existing = await prisma.place.findUnique({
        where: { slug: fields.slug },
      });
      if (existing) {
        res.status(409).json({ message: 'Slug địa điểm đã tồn tại.' });
        return;
      }

      const tags =
        tagSlugs && tagSlugs.length > 0
          ? await prisma.tag.findMany({ where: { slug: { in: tagSlugs } } })
          : [];

      const created = await prisma.place.create({
        data: {
          ...fields,
          tags: {
            create: tags.map((tag) => ({ tagId: tag.id })),
          },
        },
        include: {
          tags: { include: { tag: true } },
        },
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

// PATCH /api/places/:id (Admin)
router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { tagSlugs, ...fields } = placeBodySchema.partial().parse(req.body);

      const existing = await prisma.place.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm.' });
        return;
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (tagSlugs !== undefined) {
          await tx.placeTag.deleteMany({ where: { placeId: id } });
          if (tagSlugs.length > 0) {
            const tags = await tx.tag.findMany({
              where: { slug: { in: tagSlugs } },
            });
            await tx.placeTag.createMany({
              data: tags.map((tag) => ({ placeId: id, tagId: tag.id })),
            });
          }
        }

        return tx.place.update({
          where: { id },
          data: fields,
          include: { tags: { include: { tag: true } } },
        });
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
      if (existing.images.length > 0) {
        await Promise.allSettled(
          existing.images.map((url) => deleteCloudinaryByUrl(url))
        );
      }

      res.json({ message: 'Đã xóa địa điểm thành công.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
