import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** 业务错误:携带 HTTP 状态码与可选的错误码/附加信息,由全局错误中间件统一输出 */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** 包装 async 路由处理器,把 rejected Promise 交给 Express 错误中间件 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
