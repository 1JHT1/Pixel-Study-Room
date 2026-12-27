import { Router } from 'express';
import { compare, hash } from 'bcryptjs';
import { clearAuthCookie, readUserId, requireAuth, setAuthCookie, signAuthToken } from '../auth';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../http';
import { serializeAvatar, serializeSession, serializeUser } from '../serializers';
import { findDefaultAvatar } from '../services/avatarService';
import { loginSchema, registerSchema, themeSchema } from '../validation';

export const authRouter = Router();

// POST /api/auth/register 注册
authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);

    const emailTaken = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } });
    if (emailTaken) throw new HttpError(409, '该邮箱已注册', 'EMAIL_TAKEN');

    const nameTaken = await prisma.user.findFirst({ where: { username: data.username }, select: { id: true } });
    if (nameTaken) throw new HttpError(409, '该用户名已被使用', 'USERNAME_TAKEN');

    const passwordHash = await hash(data.password, 10);
    const user = await prisma.user.create({
      data: { username: data.username, email: data.email, passwordHash },
    });

    setAuthCookie(res, signAuthToken(user.id, false), false);
    res.status(201).json({ user: serializeUser(user) });
  }),
);

// POST /api/auth/login 登录(邮箱或用户名 + 密码)
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const identifier = data.identifier.trim();

    const user =
      (await prisma.user.findUnique({ where: { email: identifier.toLowerCase() } })) ??
      (await prisma.user.findFirst({ where: { username: identifier } }));

    if (!user) throw new HttpError(401, '账号或密码错误', 'INVALID_CREDENTIALS');

    const ok = await compare(data.password, user.passwordHash);
    if (!ok) throw new HttpError(401, '账号或密码错误', 'INVALID_CREDENTIALS');

    setAuthCookie(res, signAuthToken(user.id, data.rememberMe), data.rememberMe);
    res.json({ user: serializeUser(user) });
  }),
);

// POST /api/auth/logout 退出
authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// GET /api/auth/me 当前用户 + 默认形象 + 进行中的自习(未登录返回 null)
authRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const uid = readUserId(req);
    if (!uid) {
      res.json({ user: null, avatar: null, activeSession: null });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: uid } });
    if (!user) {
      clearAuthCookie(res);
      res.json({ user: null, avatar: null, activeSession: null });
      return;
    }
    const [avatar, activeSession] = await Promise.all([
      findDefaultAvatar(user),
      prisma.studySession.findFirst({
        where: { userId: user.id, status: 'active' },
        orderBy: { startAt: 'desc' },
      }),
    ]);
    res.json({
      user: serializeUser(user),
      avatar: serializeAvatar(avatar),
      activeSession: activeSession ? serializeSession(activeSession) : null,
    });
  }),
);

// PUT /api/auth/theme 同步主题偏好
authRouter.put(
  '/theme',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { theme } = themeSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.userId! },
      data: { themePref: theme },
    });
    res.json({ user: serializeUser(user) });
  }),
);
