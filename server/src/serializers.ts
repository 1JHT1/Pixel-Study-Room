import type { Achievement, Avatar, DailyTask, SessionMetric, StudySession, User } from '@prisma/client';
import { avatarConfigSchema, DEFAULT_AVATAR, type AvatarConfig } from './validation';

/** 安全解析头像配置(读取数据库 JSON 时兜底为默认形象) */
export function parseAvatarConfig(json: string | null | undefined): AvatarConfig {
  if (!json) return DEFAULT_AVATAR;
  try {
    const parsed = avatarConfigSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
}

export function serializeUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    themePref: user.themePref,
    defaultAvatarId: user.defaultAvatarId,
    createdAt: user.createdAt.toISOString(),
  };
}

export function serializeAvatar(avatar: Avatar | null) {
  if (!avatar) return null;
  return {
    id: avatar.id,
    config: parseAvatarConfig(avatar.configJson),
    isDefault: avatar.isDefault,
    createdAt: avatar.createdAt.toISOString(),
  };
}

export function serializeMetric(m: SessionMetric) {
  return {
    dimension: m.dimension,
    rawValue: m.rawValue,
    score: m.score,
  };
}

export function serializeSession(session: StudySession, metrics?: SessionMetric[]) {
  return {
    id: session.id,
    userId: session.userId,
    seatId: session.seatId,
    avatarConfig: parseAvatarConfig(session.avatarConfig),
    startAt: session.startAt.toISOString(),
    endAt: session.endAt ? session.endAt.toISOString() : null,
    plannedMinutes: session.plannedMinutes,
    actualMinutes: session.actualMinutes,
    goalText: session.goalText,
    tasksPlanned: session.tasksPlanned,
    tasksDone: session.tasksDone,
    focusSegments: session.focusSegments,
    hasReview: session.hasReview,
    noteWords: session.noteWords,
    noteText: session.noteText,
    isNight: session.isNight,
    status: session.status,
    metrics: metrics ? metrics.map(serializeMetric) : undefined,
  };
}

export function serializeTask(task: DailyTask) {
  return {
    id: task.id,
    date: task.date,
    title: task.title,
    done: task.done,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
  };
}

export function serializeAchievement(a: Achievement) {
  return {
    id: a.id,
    title: a.title,
    badgeType: a.badgeType,
    lit: a.lit,
    litAt: a.litAt ? a.litAt.toISOString() : null,
    stored: a.stored,
    slot: a.slot,
    createdAt: a.createdAt.toISOString(),
  };
}
