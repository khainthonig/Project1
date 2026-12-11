import { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        message: 'File ảnh vượt quá dung lượng tối đa 10MB.',
      });
      return;
    }
    res.status(400).json({
      message: `Lỗi tải file: ${err.message}`,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      message: 'Dữ liệu không hợp lệ.',
      errors: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  console.error(err);
  res.status(500).json({
    message: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
  });
}
