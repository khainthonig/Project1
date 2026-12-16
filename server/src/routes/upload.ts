import { Router, Response, NextFunction } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { z } from 'zod';
import { AuthRequest, optionalAuth, requireAdmin, requireAuth } from '../middlewares/auth';
import { uploadLimiter } from '../middlewares/rateLimit';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Chỉ chấp nhận file ảnh (jpg, png, webp).'));
      return;
    }
    cb(null, true);
  },
});

function configureCloudinary(): boolean {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return false;

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
  return true;
}

export function extractCloudinaryPublicId(url: string): string | null {
  // VD: https://res.cloudinary.com/demo/image/upload/v1700000000/hanoi-vibes/places/abc.jpg
  const match = url.match(
    /res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+(?:\?.*)?$/i
  );
  return match ? match[1] : null;
}

export async function deleteCloudinaryByUrl(url: string): Promise<boolean> {
  const publicId = extractCloudinaryPublicId(url);
  if (!publicId) return false;
  if (!configureCloudinary()) return false;

  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
  });
  return result.result === 'ok' || result.result === 'not found';
}

function uploadBufferToCloudinary(
  buffer: Buffer
): Promise<{ secure_url: string }> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'hanoi-vibes/places',
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error('Upload Cloudinary thất bại.'));
          return;
        }
        resolve({ secure_url: result.secure_url });
      }
    );
    stream.end(buffer);
  });
}

// POST /api/upload (Cho phép cả khách/người dùng đăng bài & admin)
router.post(
  '/',
  optionalAuth,
  uploadLimiter,
  upload.single('image'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({ message: 'Vui lòng chọn file ảnh để tải lên.' });
        return;
      }

      if (!configureCloudinary()) {
        res.status(503).json({
          message:
            'Chưa cấu hình CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY hoặc CLOUDINARY_API_SECRET trong server/.env.',
        });
        return;
      }

      const result = await uploadBufferToCloudinary(req.file.buffer);
      res.status(201).json({ url: result.secure_url });
    } catch (err) {
      next(err);
    }
  }
);

const deleteBodySchema = z.object({
  url: z.string().url('URL ảnh không hợp lệ'),
});

// DELETE /api/upload (Admin) - Xóa ảnh trên Cloudinary theo URL
router.delete(
  '/',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { url } = deleteBodySchema.parse(req.body);
      const deleted = await deleteCloudinaryByUrl(url);
      res.json({
        deleted,
        message: deleted
          ? 'Đã xóa ảnh khỏi Cloudinary.'
          : 'Ảnh không nằm trên Cloudinary hoặc đã được xóa trước đó.',
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
