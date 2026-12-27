import { Router } from 'express';
import { requireAuth } from '../auth';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../http';
import { parseAvatarConfig, serializeMetric, serializeSession } from '../serializers';
import { getAvatarConfigOrDefault } from '../services/avatarService';
import { computeSessionMetrics, isNightTime, loadMetricContext } from '../services/statsService';
import { enterRoomSchema, leaveRoomSchema } from '../validation';

export const roomRouter = Router();

// GET /api/room/layout 座位布局 + 实时占用状态(MVP 前端 8 秒轮询)
roomRouter.get(
  '/layout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [seats, activeSessions] = await Promise.all([
      prisma.seat.findMany({ orderBy: [{ tableId: 'asc' }, { side: 'asc' }, { index: 'asc' }] }),
      prisma.studySession.findMany({
        where: { status: 'active' },
        include: { user: { select: { id: true, username: true } } },
      }),
    ]);

    const occBySeat = new Map(activeSessions.map((s) => [s.seatId, s]));
    const myActive = activeSessions.find((s) => s.userId === req.userId);

    res.json({
      seats: seats.map((seat) => {
        const occ = occBySeat.get(seat.id);
        return {
          id: seat.id,
          tableId: seat.tableId,
          side: seat.side,
          index: seat.index,
          occupied: occ
            ? {
                sessionId: occ.id,
                userId: occ.userId,
                username: occ.user.username,
                avatarConfig: parseAvatarConfig(occ.avatarConfig),
                isSelf: occ.userId === req.userId,
                startAt: occ.startAt.toISOString(),
              }
            : null,
        };
      }),
      myActiveSession: myActive ? { sessionId: myActive.id, seatId: myActive.seatId } : null,
      serverTime: new Date().toISOString(),
    });
  }),
);

// POST /api/room/enter 进入座位,创建自习 session
roomRouter.post(
  '/enter',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = enterRoomSchema.parse(req.body);
    const userId = req.userId!;
    // 事务外先取默认形象,减少事务内查询
    const fallbackAvatar = data.avatarConfig ? data.avatarConfig : await getAvatarConfigOrDefault(userId);

    // 事务内校验:同一用户只能有一个 active session;座位空闲才能占用
    const session = await prisma.$transaction(async (tx) => {
      const myActive = await tx.studySession.findFirst({ where: { userId, status: 'active' } });
      if (myActive) {
        throw new HttpError(409, '你已在自习中,请先结束当前自习', 'ACTIVE_SESSION_EXISTS', {
          sessionId: myActive.id,
        });
      }

      const seat = await tx.seat.findUnique({ where: { id: data.seatId } });
      if (!seat) throw new HttpError(404, '座位不存在', 'SEAT_NOT_FOUND');

      const occupied = await tx.studySession.findFirst({
        where: { seatId: data.seatId, status: 'active' },
        select: { id: true },
      });
      if (occupied) throw new HttpError(409, '该座位已被占用,请换一个座位', 'SEAT_OCCUPIED');

      const now = new Date();
      return tx.studySession.create({
        data: {
          userId,
          seatId: data.seatId,
          avatarConfig: JSON.stringify(fallbackAvatar),
          startAt: now,
          plannedMinutes: data.plannedMinutes,
          goalText: data.goalText,
          tasksPlanned: data.tasksPlanned,
          isNight: isNightTime(now),
          status: 'active',
        },
      });
    });

    res.status(201).json({ session: serializeSession(session) });
  }),
);

// POST /api/room/leave 结束自习,保存记录并计算 8 维指标
roomRouter.post(
  '/leave',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = leaveRoomSchema.parse(req.body);
    const userId = req.userId!;

    const session = await prisma.studySession.findUnique({ where: { id: data.sessionId } });
    if (!session) throw new HttpError(404, '自习记录不存在', 'SESSION_NOT_FOUND');
    if (session.userId !== userId) throw new HttpError(403, '无权操作他人的自习记录', 'FORBIDDEN');
    if (session.status !== 'active') throw new HttpError(409, '本次自习已结束', 'SESSION_FINISHED');

    const endAt = new Date();
    const actualMinutes = Math.max(1, Math.round((endAt.getTime() - session.startAt.getTime()) / 60000));

    // 复盘笔记原文存在 noteText 中时以原文为准,重新计算字数与是否有复盘(兼容只传 hasReview/noteWords 的旧客户端)
    const noteText = data.noteText.trim();
    const hasReview = noteText.length > 0 ? true : data.hasReview;
    const noteWords = noteText.length > 0 ? noteText.replace(/\s/g, '').length : data.noteWords;

    const ctx = await loadMetricContext(userId, session.startAt);
    const metrics = computeSessionMetrics(
      {
        startAt: session.startAt,
        endAt,
        plannedMinutes: session.plannedMinutes,
        actualMinutes,
        tasksPlanned: session.tasksPlanned,
        tasksDone: data.tasksDone,
        focusSegments: data.focusSegments,
        hasReview,
        noteWords,
      },
      ctx,
    );

    const [updated] = await prisma.$transaction([
      prisma.studySession.update({
        where: { id: session.id },
        data: {
          endAt,
          actualMinutes,
          tasksDone: data.tasksDone,
          focusSegments: data.focusSegments,
          hasReview,
          noteWords,
          noteText,
          status: 'finished',
        },
      }),
      prisma.sessionMetric.deleteMany({ where: { sessionId: session.id } }),
      prisma.sessionMetric.createMany({
        data: metrics.map((m) => ({
          sessionId: session.id,
          dimension: m.dimension,
          rawValue: m.rawValue,
          score: m.score,
        })),
      }),
    ]);

    const savedMetrics = await prisma.sessionMetric.findMany({ where: { sessionId: session.id } });
    res.json({
      session: serializeSession(updated, savedMetrics),
      metrics: savedMetrics.map(serializeMetric),
    });
  }),
);
