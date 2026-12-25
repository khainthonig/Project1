import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAdmin, requireAuth } from '../middlewares/auth';

const router = Router();

const SEASON_THEME_KEY = 'season_theme';
const VALID_SEASONS = ['noel', 'tet', 'none'] as const;
type SeasonTheme = (typeof VALID_SEASONS)[number];

const seasonThemeSchema = z.object({
  season: z.enum(VALID_SEASONS),
});

function parseSeason(val?: string | null): SeasonTheme {
  if (val === 'noel' || val === 'tet' || val === 'none') return val;
  return 'noel';
}

// GET /api/settings/theme (Công khai - mọi người dùng đều đọc được)
router.get(
  '/theme',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const setting = await prisma.siteSetting.findUnique({
        where: { key: SEASON_THEME_KEY },
      });
      res.json({ season: parseSeason(setting?.value) });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/settings/theme (Chỉ Admin được đổi, áp dụng toàn trang)
router.put(
  '/theme',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { season } = seasonThemeSchema.parse(req.body);
      await prisma.siteSetting.upsert({
        where: { key: SEASON_THEME_KEY },
        update: { value: season },
        create: { key: SEASON_THEME_KEY, value: season },
      });
      res.json({
        season,
        message: 'Đã cập nhật chủ đề toàn trang.',
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
