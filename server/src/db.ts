import { PrismaClient } from '@prisma/client';
// 先加载 config 以确保 .env 中的 DATABASE_URL 在 PrismaClient 实例化前就绪
import { config } from './config';

export const prisma = new PrismaClient();

export { config };
