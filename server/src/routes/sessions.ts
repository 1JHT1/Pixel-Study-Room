import { Router } from 'express';
import { requireAuth } from '../auth';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../http';
import { serializeSession } from '../serializers';

export const sessionsRouter = Router();

// GET /api/sessions 历史记录(已结束,按开始时间倒序,返回全部历史)
sessionsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const sessions = await prisma.studySession.findMany({
      where: { userId: req.userId!, status: 'finished' },
      include: { metrics: true },
      orderBy: { startAt: 'desc' },
    });
    res.json({ sessions: sessions.map((s) => serializeSession(s, s.metrics)) });
  }),
);

// GET /api/sessions/active 当前进行中的自习(刷新恢复用)
sessionsRouter.get(
  '/active',
  requireAuth,
  asyncHandler(async (req, res) => {
    const session = await prisma.studySession.findFirst({
      where: { userId: req.userId!, status: 'active' },
      orderBy: { startAt: 'desc' },
    });
    res.json({ session: session ? serializeSession(session) : null });
  }),
);

// GET /api/sessions/:id 单条自习详情(含指标)
sessionsRouter.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const session = await prisma.studySession.findUnique({
      where: { id: req.params.id },
      include: { metrics: true },
    });
    if (!session) throw new HttpError(404, '自习记录不存在', 'SESSION_NOT_FOUND');
    if (session.userId !== req.userId) throw new HttpError(403, '无权查看他人的自习记录', 'FORBIDDEN');
    res.json({ session: serializeSession(session, session.metrics) });
  }),
);
