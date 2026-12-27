import { Router } from 'express';
import { requireAuth } from '../auth';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../http';
import { serializeTask } from '../serializers';
import { createTaskSchema, taskRangeSchema, toggleTaskSchema } from '../validation';

export const tasksRouter = Router();

const MAX_TASKS_PER_DAY = 50;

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
