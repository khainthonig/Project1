import rateLimit from 'express-rate-limit';
import { Role } from '@prisma/client';
import { AuthRequest } from './auth';

function createLimiter(
  windowMs: number,
  max: number,
  message: string
) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });
}

// Giới hạn chung cho toàn bộ API
export const apiLimiter = createLimiter(
  60 * 1000,
  200,
  'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'
);

// Giới hạn đăng nhập / đăng ký để chống brute-force
export const authLimiter = createLimiter(
  15 * 60 * 1000,
  15,
  'Quá nhiều lần thử đăng nhập/đăng ký, vui lòng đợi 15 phút.'
);

// Giới hạn các endpoint gọi Gemini AI (/api/chat, /api/places/smart-search)
export const aiLimiter = createLimiter(
  15 * 60 * 1000,
  25,
  'Bạn đã gửi quá nhiều yêu cầu AI, vui lòng thử lại sau ít phút.'
);

// Giới hạn upload ảnh lên Cloudinary (Admin: 100 ảnh / 15 phút, User/Khách: 30 ảnh / 15 phút)
export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) =>
    (req as AuthRequest).user?.role === Role.ADMIN ? 100 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Bạn đã tải lên quá nhiều ảnh, vui lòng thử lại sau ít phút.',
  },
});

// Giới hạn tạo địa điểm công khai (Admin không bị chặn thấp, User/Khách: 10 quán / 15 phút)
export const placeCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) =>
    (req as AuthRequest).user?.role === Role.ADMIN ? 200 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Bạn đã đăng quá nhiều địa điểm liên tiếp, vui lòng thử lại sau ít phút.',
  },
});
