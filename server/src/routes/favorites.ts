import { Router, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth } from '../middlewares/auth';

const router = Router();

// GET /api/favorites
router.get(
  '/',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const favorites = await prisma.favorite.findMany({
        where: { userId: req.user!.userId },
        orderBy: { createdAt: 'desc' },
        include: {
          place: {
            include: {
              tags: { include: { tag: true } },
            },
          },
        },
      });

      const items = favorites.map((fav) => ({
        ...fav.place,
        tags: fav.place.tags.map((pt) => pt.tag),
        favoritedAt: fav.createdAt,
      }));

      res.json({ items });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/favorites/:placeId (Toggle)
router.post(
  '/:placeId',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const placeId = String(req.params.placeId);
      const userId = req.user!.userId;

      const place = await prisma.place.findUnique({ where: { id: placeId } });
      if (!place) {
        res.status(404).json({ message: 'Không tìm thấy địa điểm.' });
        return;
      }

      const existing = await prisma.favorite.findUnique({
        where: { userId_placeId: { userId, placeId } },
      });

      if (existing) {
        await prisma.favorite.delete({
          where: { userId_placeId: { userId, placeId } },
        });
        res.json({ favorited: false, message: 'Đã bỏ khỏi danh sách yêu thích.' });
        return;
      }

      await prisma.favorite.create({
        data: { userId, placeId },
      });
      res.status(201).json({ favorited: true, message: 'Đã lưu vào yêu thích.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
