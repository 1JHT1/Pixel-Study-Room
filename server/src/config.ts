import fs from 'node:fs';
import path from 'node:path';

// 加载 server/.env(dev 下 __dirname=server/src, build 下 __dirname=server/dist)
function loadEnvFile() {
  const envPath = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envPath);
    } catch {
      // 已存在的环境变量优先级更高,解析失败时忽略
    }
  }
}

loadEnvFile();

export const config = {
  port: Number(process.env.PORT || 3001),
  jwtSecret: process.env.JWT_SECRET || 'pixel-study-room-dev-secret',
  isProd: process.env.NODE_ENV === 'production',
  cookieName: 'sr_token',
};
