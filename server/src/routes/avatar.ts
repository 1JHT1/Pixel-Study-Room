import { Router } from 'express';
import { requireAuth } from '../auth';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../http';
import { serializeAvatar } from '../serializers';
import { findDefaultAvatar, saveDefaultAvatar } from '../services/avatarService';
import { avatarConfigSchema } from '../validation';

export const avatarRouter = Router();

// GET /api/avatar 获取默认形象
avatarRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) throw new HttpError(401, '登录已失效', 'UNAUTHORIZED');
    const avatar = await findDefaultAvatar(user);
    res.json({ avatar: serializeAvatar(avatar) });
  }),
);

// PUT /api/avatar 保存/更新形象,请求体 { config }
avatarRouter.put(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const config = avatarConfigSchema.parse(req.body?.config);
    const avatar = await saveDefaultAvatar(req.userId!, config);
    res.json({ avatar: serializeAvatar(avatar) });
  }),
);
