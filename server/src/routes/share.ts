import { Router, Request, Response, NextFunction } from 'express';
import { PlaceStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';

const router = Router();

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getClientBaseUrl(): string {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  const first = raw.split(',')[0]?.trim() || 'http://localhost:5173';
  return first.replace(/\/+$/, '');
}

// GET /share/places/:slug - Trả HTML có Open Graph meta động cho bot Zalo/Facebook/Messenger
router.get(
  '/places/:slug',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = String(req.params.slug);
      const clientBase = getClientBaseUrl();
      const targetUrl = `${clientBase}/places/${encodeURIComponent(slug)}`;

      const place = await prisma.place.findUnique({
        where: { slug },
        select: {
          name: true,
          description: true,
          district: true,
          address: true,
          images: true,
          status: true,
          avgRating: true,
        },
      });

      if (!place || place.status !== PlaceStatus.APPROVED) {
        res.redirect(302, targetUrl);
        return;
      }

      const title = `${place.name} — ${place.district} | Gặp tý không`;
      const descBase = place.description.replace(/\s+/g, ' ').trim();
      const description =
        descBase.length > 160 ? `${descBase.slice(0, 157)}...` : descBase;
      const image =
        place.images[0] ||
        'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80';

      const html = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Gặp tý không" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta property="og:url" content="${escapeHtml(targetUrl)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    <meta http-equiv="refresh" content="0;url=${escapeHtml(targetUrl)}" />
  </head>
  <body>
    <p>Đang chuyển hướng tới <a href="${escapeHtml(targetUrl)}">${escapeHtml(place.name)}</a>...</p>
    <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
  </body>
</html>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
