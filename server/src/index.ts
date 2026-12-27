import express from 'express';
import cookieParser from 'cookie-parser';
import { ZodError } from 'zod';
import { config, prisma } from './db';
import { HttpError } from './http';
import { achievementsRouter } from './routes/achievements';
import { authRouter } from './routes/auth';
import { avatarRouter } from './routes/avatar';
import { roomRouter } from './routes/room';
import { sessionsRouter } from './routes/sessions';
import { statsRouter } from './routes/stats';
import { tasksRouter } from './routes/tasks';
import { ensureSeatSeed } from './seed';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// 健康检查
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'pixel-study-room', time: new Date().toISOString() });
});

// 业务模块
app.use('/api/auth', authRouter);
app.use('/api/avatar', avatarRouter);
app.use('/api/room', roomRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/stats', statsRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/achievements', achievementsRouter);

// API 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: '接口不存在', code: 'NOT_FOUND' });
});

// 全局错误处理
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    res.status(400).json({
      error: first ? `参数校验失败: ${first.message}` : '参数校验失败',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, code: err.code, ...(err.extra ?? {}) });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: '请求体不是合法的 JSON', code: 'BAD_JSON' });
    return;
  }
  console.error('[server] unhandled error:', err);
  res.status(500).json({ error: '服务器内部错误', code: 'INTERNAL_ERROR' });
});

async function main(): Promise<void> {
  await ensureSeatSeed();
  app.listen(config.port, () => {
    console.log(`[server] 像素自习室 API 已启动: http://localhost:${config.port}`);
  });
}

main().catch(async (err) => {
  console.error('[server] 启动失败:', err);
  await prisma.$disconnect();
  process.exit(1);
});
