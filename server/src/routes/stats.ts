import { Router } from 'express';
import { requireAuth } from '../auth';
import { asyncHandler } from '../http';
import { buildRadar } from '../services/statsService';

export const statsRouter = Router();

// GET /api/stats/radar 8 维雷达图数据(基于全部历史记录,不限制时间范围)
statsRouter.get(
  '/radar',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await buildRadar(req.userId!);
    res.json(data);
  }),
);
