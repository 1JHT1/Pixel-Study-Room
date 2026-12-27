/** API 请求统一封装:同源 Cookie 鉴权、JSON 编解码、错误统一抛出 ApiError */

export class ApiError extends Error {
  status: number;
  code?: string;
  data: Record<string, unknown> | null;

  constructor(status: number, message: string, code?: string, data?: Record<string, unknown> | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data ?? null;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, '网络连接失败,请检查网络后重试', 'NETWORK_ERROR');
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  const obj = (data && typeof data === 'object' ? data : null) as Record<string, unknown> | null;

  if (!res.ok) {
    const message = typeof obj?.error === 'string' ? obj.error : `请求失败(${res.status})`;
    const code = typeof obj?.code === 'string' ? obj.code : undefined;
    throw new ApiError(res.status, message, code, obj);
  }

  return data as T;
}
