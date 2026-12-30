import type { DailyTask } from '@prisma/client';
import { Router } from 'express';
import { requireAuth } from '../auth';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../http';
import { serializeTask } from '../serializers';
import { carryOverTasksSchema, createTaskSchema, taskRangeSchema, toggleTaskSchema } from '../validation';

export const tasksRouter = Router();

const MAX_TASKS_PER_DAY = 50;

/** YYYY-MM-DD 的前一天(按 UTC 计算,不受时区/夏令时影响) */
function previousDateKey(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d) - 86400000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${prev.getUTCFullYear()}-${pad(prev.getUTCMonth() + 1)}-${pad(prev.getUTCDate())}`;
}

// GET /api/tasks?from=YYYY-MM-DD&to=YYYY-MM-DD 按日期范围查询每日任务(日历按月展示,按天查看完成情况)
tasksRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { from, to } = taskRangeSchema.parse({ from: req.query.from, to: req.query.to });
    const tasks = await prisma.dailyTask.findMany({
      where: { userId: req.userId!, date: { gte: from, lte: to } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    res.json({ tasks: tasks.map(serializeTask) });
  }),
);

// POST /api/tasks 为某一天添加任务(点击日历添加当日任务)
tasksRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = createTaskSchema.parse(req.body);
    const userId = req.userId!;
    const count = await prisma.dailyTask.count({ where: { userId, date: data.date } });
    if (count >= MAX_TASKS_PER_DAY) {
      throw new HttpError(409, `每天最多添加 ${MAX_TASKS_PER_DAY} 项任务`, 'TASK_LIMIT');
    }
    const task = await prisma.dailyTask.create({
      data: { userId, date: data.date, title: data.title },
    });
    res.status(201).json({ task: serializeTask(task) });
  }),
);

// POST /api/tasks/carry-over 从昨天(目标日期的前一天)的任务中挑选选定任务(taskIds)沿用到目标日期
// 新建为未完成任务;当天已有同名任务、昨天内重复标题或超出每日上限的会被跳过
tasksRouter.post(
  '/carry-over',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = carryOverTasksSchema.parse(req.body);
    const userId = req.userId!;
    const from = previousDateKey(data.date);
    const to = data.date;

    const result = await prisma.$transaction(async (tx) => {
      const prevTasks = await tx.dailyTask.findMany({
        where: { userId, date: from },
        orderBy: { createdAt: 'asc' },
      });
      const existing = await tx.dailyTask.findMany({
        where: { userId, date: to },
        orderBy: { createdAt: 'asc' },
      });

      // 只保留属于该用户昨天任务、且被选中的任务(保持昨天顺序)
      const selectedIds = new Set(data.taskIds);
      const picked = prevTasks.filter((t) => selectedIds.has(t.id));
      const seen = new Set(existing.map((t) => t.title));
      const capacity = Math.max(0, MAX_TASKS_PER_DAY - existing.length);
      const created: DailyTask[] = [];
      let skipped = 0;
      for (const task of picked) {
        if (seen.has(task.title) || created.length >= capacity) {
          skipped += 1;
          continue;
        }
        seen.add(task.title);
        const row = await tx.dailyTask.create({ data: { userId, date: to, title: task.title } });
        created.push(row);
      }
      return { created, skipped, existing };
    });

    res.json({
      date: to,
      from,
      created: result.created.length,
      skipped: result.skipped,
      tasks: [...result.existing, ...result.created].map(serializeTask),
    });
  }),
);

// PATCH /api/tasks/:id 点击切换任务是否完成,完成时记录完成时间
tasksRouter.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = toggleTaskSchema.parse(req.body);
    const task = await prisma.dailyTask.findUnique({ where: { id: req.params.id } });
    if (!task) throw new HttpError(404, '任务不存在', 'TASK_NOT_FOUND');
    if (task.userId !== req.userId) throw new HttpError(403, '无权操作他人的任务', 'FORBIDDEN');
    const updated = await prisma.dailyTask.update({
      where: { id: task.id },
      data: { done: data.done, completedAt: data.done ? new Date() : null },
    });
    res.json({ task: serializeTask(updated) });
  }),
);

// DELETE /api/tasks/:id 删除任务
tasksRouter.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const task = await prisma.dailyTask.findUnique({ where: { id: req.params.id } });
    if (!task) throw new HttpError(404, '任务不存在', 'TASK_NOT_FOUND');
    if (task.userId !== req.userId) throw new HttpError(403, '无权删除他人的任务', 'FORBIDDEN');
    await prisma.dailyTask.delete({ where: { id: task.id } });
    res.json({ ok: true });
  }),
);
