import { Router, Response, NextFunction } from 'express';
import { Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth } from '../middlewares/auth';
import { deleteCloudinaryByUrl } from './upload';

const router = Router();

const createReviewSchema = z.object({
  rating: z.number().int().min(1, 'Đánh giá từ 1 đến 5 sao').max(5),
  comment: z.string().trim().min(3, 'Nhận xét quá ngắn').max(1500),
  images: z.array(z.string().url()).max(5).default([]),
});

async function recalculatePlaceRating(
  tx: Prisma.TransactionClient,
  placeId: string
): Promise<void> {
  const stats = await tx.review.aggregate({
    where: { placeId },
    _avg: { rating: true },
    _count: { rating: true },
  });

  const avg = stats._avg.rating ?? 0;
  await tx.place.update({
    where: { id: placeId },
    data: {
      avgRating: Math.round(avg * 10) / 10,
      reviewCount: stats._count.rating,
    },
  });
}

// POST /api/places/:placeId/reviews
router.post(
  '/places/:placeId/reviews',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const placeId = String(req.params.placeId);
      const data = createReviewSchema.parse(req.body);

      const place = await prisma.place.findUnique({ where: { id: placeId } });
      if (!place) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm.' });
        return;
      }

      const review = await prisma.$transaction(async (tx) => {
        const created = await tx.review.create({
          data: {
            userId: req.user!.userId,
            placeId,
            rating: data.rating,
            comment: data.comment,
            images: data.images,
          },
          include: {
            user: {
              select: { id: true, name: true, avatarUrl: true },
            },
          },
        });

        await recalculatePlaceRating(tx, placeId);
        return created;
      });

      res.status(201).json({ review });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/reviews/:id
router.delete(
  '/reviews/:id',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.review.findUnique({ where: { id } });

      if (!existing) {
        res.status(404).json({ message: 'Không tìm thấy đánh giá.' });
        return;
      }

      const isOwner = existing.userId === req.user!.userId;
      const isAdmin = req.user!.role === Role.ADMIN;
      if (!isOwner && !isAdmin) {
        res
          .status(403)
          .json({ message: 'Bạn không có quyền xóa đánh giá này.' });
        return;
      }

      await prisma.$transaction(async (tx) => {
        await tx.review.delete({ where: { id } });
        await recalculatePlaceRating(tx, existing.placeId);
      });

      if (existing.images.length > 0) {
        await Promise.allSettled(
          existing.images.map((url) => deleteCloudinaryByUrl(url))
        );
      }

      res.json({ message: 'Đã xóa đánh giá.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
