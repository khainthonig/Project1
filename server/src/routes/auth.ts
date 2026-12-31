import { Router, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth, signToken } from '../middlewares/auth';
import { authLimiter } from '../middlewares/rateLimit';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Tên phải có ít nhất 2 ký tự').max(80),
  email: z.string().trim().email('Email không hợp lệ').toLowerCase(),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ').toLowerCase(),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

router.post('/register', authLimiter, async (req, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existing) {
      res.status(409).json({ message: 'Email này đã được đăng ký.' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        role: true,
        createdAt: true,
      },
    });

    const token = signToken({ userId: user.id, role: user.role });
    res.status(201).json({ user, token });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, async (req, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: data.email },
    });
    if (!user) {
      res.status(401).json({ message: 'Email hoặc mật khẩu không đúng.' });
      return;
    }

    const isMatch = await bcrypt.compare(data.password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ message: 'Email hoặc mật khẩu không đúng.' });
      return;
    }

    const token = signToken({ userId: user.id, role: user.role });
    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        role: user.role,
        createdAt: user.createdAt,
      },
      token,
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/me',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user!.userId },
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          role: true,
          createdAt: true,
        },
      });

      if (!user) {
        res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
        return;
      }

      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

const updateMeSchema = z.object({
  name: z.string().trim().min(2, 'Tên phải có ít nhất 2 ký tự').max(80).optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự')
    .max(100)
    .optional(),
});

router.patch(
  '/me',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const data = updateMeSchema.parse(req.body);

      const user = await prisma.user.findUnique({
        where: { id: req.user!.userId },
      });
      if (!user) {
        res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
        return;
      }

      const updateData: { name?: string; passwordHash?: string } = {};
      if (data.name && data.name !== user.name) {
        updateData.name = data.name;
      }

      if (data.newPassword) {
        if (!data.currentPassword) {
          res.status(400).json({
            message: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.',
          });
          return;
        }
        const ok = await bcrypt.compare(data.currentPassword, user.passwordHash);
        if (!ok) {
          res.status(400).json({ message: 'Mật khẩu hiện tại không đúng.' });
          return;
        }
        updateData.passwordHash = await bcrypt.hash(data.newPassword, 10);
      }

      const updated = await prisma.user.update({
        where: { id: user.id },
        data: updateData,
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          role: true,
          createdAt: true,
        },
      });

      res.json({
        user: updated,
        message: 'Đã cập nhật thông tin tài khoản.',
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
