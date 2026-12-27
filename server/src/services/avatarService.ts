import type { Avatar, User } from '@prisma/client';
import { prisma } from '../db';
import { parseAvatarConfig } from '../serializers';
import { DEFAULT_AVATAR, type AvatarConfig } from '../validation';

/** 查找用户当前默认形象(优先 defaultAvatarId,其次最早的 avatar 记录) */
export async function findDefaultAvatar(user: Pick<User, 'id' | 'defaultAvatarId'>): Promise<Avatar | null> {
  if (user.defaultAvatarId) {
    const byId = await prisma.avatar.findUnique({ where: { id: user.defaultAvatarId } });
    if (byId && byId.userId === user.id) return byId;
  }
  return prisma.avatar.findFirst({
    where: { userId: user.id },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
}

/** 获取用户默认形象配置,不存在时回退到初始形象 */
export async function getAvatarConfigOrDefault(userId: string): Promise<AvatarConfig> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return DEFAULT_AVATAR;
  const avatar = await findDefaultAvatar(user);
  return avatar ? parseAvatarConfig(avatar.configJson) : DEFAULT_AVATAR;
}

/** 保存/更新用户默认形象(单用户在 MVP 中维护一条默认形象记录) */
export async function saveDefaultAvatar(userId: string, config: AvatarConfig): Promise<Avatar> {
  const configJson = JSON.stringify(config);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.avatar.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    const avatar = existing
      ? await tx.avatar.update({ where: { id: existing.id }, data: { configJson, isDefault: true } })
      : await tx.avatar.create({ data: { userId, configJson, isDefault: true } });
    await tx.user.update({ where: { id: userId }, data: { defaultAvatarId: avatar.id } });
    return avatar;
  });
}
