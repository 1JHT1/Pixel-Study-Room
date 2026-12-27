import { randomInt } from 'node:crypto';
import { Router, type Response } from 'express';
import { requireAuth } from '../auth';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../http';
import { serializeAchievement } from '../serializers';
import { achievementActionSchema, createAchievementSchema } from '../validation';

export const achievementsRouter = Router();

// 成就栏可挂 2 行 × 5 列共 10 个徽章,宝箱初始容量 100 个
const BOARD_SLOTS = 10;
const CHEST_CAPACITY = 100;
const BADGE_KINDS = 10;
const MAX_ACHIEVEMENTS = 200;

type AchievementRow = {
  id: string;
  userId: string;
  title: string;
  badgeType: number;
  lit: boolean;
  litAt: Date | null;
  stored: boolean;
  slot: number | null;
  createdAt: Date;
};

/** 找出成就栏 0..9 槽位中最小的空位(仅考虑未收入宝箱的徽章) */
function findFreeSlot(rows: AchievementRow[]): number | null {
  const used = new Set<number>();
  for (const row of rows) {
    if (!row.stored && row.slot !== null) used.add(row.slot);
  }
  for (let s = 0; s < BOARD_SLOTS; s += 1) {
    if (!used.has(s)) return s;
  }
  return null;
}

async function loadUserAchievements(userId: string): Promise<AchievementRow[]> {
  return prisma.achievement.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
}

function sendList(res: Response, rows: AchievementRow[], extra?: Record<string, unknown>) {
  res.json({
    achievements: rows.map(serializeAchievement),
    boardSlots: BOARD_SLOTS,
    chestCapacity: CHEST_CAPACITY,
    ...(extra ?? {}),
  });
}

// GET /api/achievements 获取当前用户的全部成就徽章
achievementsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = await loadUserAchievements(req.userId!);
    sendList(res, rows);
  }),
);

// POST /api/achievements 创建成就,随机生成 10 种像素徽章之一;有空槽时自动挂上成就栏
achievementsRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = createAchievementSchema.parse(req.body);
    const userId = req.userId!;
    const badgeType = randomInt(0, BADGE_KINDS);

    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.achievement.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (rows.length >= MAX_ACHIEVEMENTS) {
        throw new HttpError(409, `最多保存 ${MAX_ACHIEVEMENTS} 个成就徽章`, 'ACHIEVEMENT_LIMIT');
      }
      const slot = findFreeSlot(rows);
      const created = await tx.achievement.create({
        data: { userId, title: data.title, badgeType, slot },
      });
      return { created, rows: [...rows, created] };
    });

    res.status(201).json({
      achievement: serializeAchievement(result.created),
      achievements: result.rows.map(serializeAchievement),
      boardSlots: BOARD_SLOTS,
      chestCapacity: CHEST_CAPACITY,
    });
  }),
);

// PATCH /api/achievements/:id 徽章操作:light 点亮 / store 存入宝箱 / retrieve 从宝箱取出挂回 / hang 挂上成就栏
achievementsRouter.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { action } = achievementActionSchema.parse(req.body);
    const userId = req.userId!;
    const id = req.params.id;

    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.achievement.findUnique({ where: { id } });
      if (!target) throw new HttpError(404, '成就徽章不存在', 'ACHIEVEMENT_NOT_FOUND');
      if (target.userId !== userId) throw new HttpError(403, '无权操作他人的成就徽章', 'FORBIDDEN');

      const rows = await tx.achievement.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
      let updated: AchievementRow = target;

      if (action === 'light') {
        // 点亮未实现的成就;已点亮时幂等返回
        if (!target.lit) {
          updated = await tx.achievement.update({
            where: { id: target.id },
            data: { lit: true, litAt: new Date() },
          });
        } else {
          updated = target;
        }
      } else if (action === 'store') {
        if (!target.lit) {
          throw new HttpError(409, '只有已完成并点亮的成就徽章才能存入宝箱', 'NOT_LIT');
        }
        if (target.stored) {
          throw new HttpError(409, '这枚徽章已经在宝箱里了', 'ALREADY_STORED');
        }
        const chestCount = rows.filter((r) => r.stored).length;
        if (chestCount >= CHEST_CAPACITY) {
          throw new HttpError(409, `宝箱已满(${CHEST_CAPACITY}/${CHEST_CAPACITY}),无法继续存放`, 'CHEST_FULL');
        }
        updated = await tx.achievement.update({
          where: { id: target.id },
          data: { stored: true, slot: null },
        });
      } else if (action === 'retrieve') {
        if (!target.stored) throw new HttpError(409, '这枚徽章不在宝箱中', 'NOT_STORED');
        const freeSlot = findFreeSlot(rows.filter((r) => r.id !== target.id));
        if (freeSlot === null) {
          throw new HttpError(409, '成就栏已挂满(2 行 × 5 个),请先腾出一个位置', 'BOARD_FULL');
        }
        updated = await tx.achievement.update({
          where: { id: target.id },
          data: { stored: false, slot: freeSlot },
        });
      } else {
        // hang:把未挂出的徽章挂到成就栏空位
        if (target.stored) throw new HttpError(409, '宝箱中的徽章请使用取出挂回', 'IS_STORED');
        if (target.slot !== null) throw new HttpError(409, '这枚徽章已经挂在成就栏上了', 'ALREADY_HUNG');
        const freeSlot = findFreeSlot(rows);
        if (freeSlot === null) {
          throw new HttpError(409, '成就栏已挂满(2 行 × 5 个),请先腾出一个位置', 'BOARD_FULL');
        }
        updated = await tx.achievement.update({
          where: { id: target.id },
          data: { slot: freeSlot },
        });
      }

      const mergedRows = rows.map((r) => (r.id === updated.id ? updated : r));
      return { updated, mergedRows };
    });

    res.json({
      achievement: serializeAchievement(result.updated),
      achievements: result.mergedRows.map(serializeAchievement),
      boardSlots: BOARD_SLOTS,
      chestCapacity: CHEST_CAPACITY,
    });
  }),
);
