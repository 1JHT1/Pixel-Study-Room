import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config';
import { prisma } from './db';
import { HttpError } from './http';

const AUTH_COOKIE = config.cookieName;
const REMEMBER_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 天
const NORMAL_MAX_AGE = 24 * 60 * 60 * 1000; // 1 天

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

/** 签发 JWT:"记住我" 时有效期 30 天,否则 1 天 */
export function signAuthToken(userId: string, remember: boolean): string {
  return jwt.sign({ uid: userId }, config.jwtSecret, {
    expiresIn: remember ? '30d' : '1d',
  });
}

/** 登录态写入 HttpOnly Cookie */
export function setAuthCookie(res: Response, token: string, remember: boolean): void {
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
    maxAge: remember ? REMEMBER_MAX_AGE : NORMAL_MAX_AGE,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE, { path: '/' });
}

/** 从 Cookie 中解析当前登录用户 ID,失败返回 null */
export function readUserId(req: Request): string | null {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token || typeof token !== 'string') return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (typeof payload === 'object' && payload && typeof payload.uid === 'string') {
      return payload.uid;
    }
    return null;
  } catch {
    return null;
  }
}

/** 必须登录:校验 Cookie 中的 JWT 并把 userId 挂到 req 上 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const uid = readUserId(req);
    if (!uid) {
      next(new HttpError(401, '请先登录', 'UNAUTHORIZED'));
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: uid }, select: { id: true } });
    if (!user) {
      next(new HttpError(401, '登录已失效,请重新登录', 'UNAUTHORIZED'));
      return;
    }
    req.userId = user.id;
    next();
  } catch (err) {
    next(err);
  }
}
