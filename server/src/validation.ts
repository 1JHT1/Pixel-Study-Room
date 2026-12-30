import { z } from 'zod';

// ---------------------------------------------------------------------------
// 像素形象配置:白名单枚举校验(文档 3.2 & 6.2)
// ---------------------------------------------------------------------------
export const avatarConfigSchema = z
  .object({
    skin: z.enum(['light', 'medium', 'dark']),
    hair: z.enum(['short', 'long', 'curly', 'bun']),
    hairColor: z.enum(['black', 'brown', 'blonde', 'pink', 'blue']),
    top: z.enum(['tshirt', 'hoodie', 'shirt']),
    bottom: z.enum(['pants', 'skirt']),
    accessory: z.enum(['none', 'glasses', 'headphones', 'hat']).default('none'),
    expression: z.enum(['normal', 'happy', 'focused']).default('normal'),
  })
  .strict();

export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: 'light',
  hair: 'short',
  hairColor: 'black',
  top: 'tshirt',
  bottom: 'pants',
  accessory: 'none',
  expression: 'normal',
};

// ---------------------------------------------------------------------------
// 账号
// ---------------------------------------------------------------------------
export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, '用户名至少 2 个字符')
    .max(20, '用户名最多 20 个字符')
    .regex(/^[\w\u4e00-\u9fa5-]+$/, '用户名只能包含中文、字母、数字、下划线和连字符'),
  email: z.string().trim().toLowerCase().email('邮箱格式不正确').max(120),
  password: z.string().min(6, '密码至少 6 位').max(72, '密码最多 72 位'),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, '请输入邮箱或用户名').max(120),
  password: z.string().min(1, '请输入密码').max(72),
  rememberMe: z.boolean().optional().default(false),
});

export const themeSchema = z.object({
  theme: z.enum(['day', 'night']),
});

// ---------------------------------------------------------------------------
// 自习室 / 自习记录
// ---------------------------------------------------------------------------
export const enterRoomSchema = z.object({
  seatId: z.string().regex(/^[A-F][1-4]$/, '座位编号不合法'),
  goalText: z.string().trim().max(200, '学习目标最多 200 字').optional().default(''),
  plannedMinutes: z.number().int().min(5, '计划时长至少 5 分钟').max(480, '计划时长最多 480 分钟').optional().default(60),
  tasksPlanned: z.number().int().min(0).max(50, '计划任务最多 50 项').optional().default(0),
  avatarConfig: avatarConfigSchema.optional(),
});

export const leaveRoomSchema = z.object({
  sessionId: z.string().min(1),
  tasksDone: z.number().int().min(0).max(200).optional().default(0),
  focusSegments: z.number().int().min(0).max(100).optional().default(0),
  hasReview: z.boolean().optional().default(false),
  noteWords: z.number().int().min(0).max(200000).optional().default(0),
  noteText: z.string().max(5000, '复盘笔记最多 5000 字').optional().default(''),
});

// ---------------------------------------------------------------------------
// 每日任务(自习室墙上日历)
// ---------------------------------------------------------------------------
/** YYYY-MM-DD 日历日期(校验格式与真实存在) */
const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, '日期不存在');

export const createTaskSchema = z.object({
  date: dateKeySchema,
  title: z.string().trim().min(1, '请输入任务内容').max(100, '任务内容最多 100 字'),
});

export const toggleTaskSchema = z.object({
  done: z.boolean(),
});

export const carryOverTasksSchema = z.object({
  date: dateKeySchema,
  taskIds: z
    .array(z.string().min(1))
    .min(1, '请至少选择一条要沿用的任务')
    .max(50, '一次最多沿用 50 条任务'),
});

export const taskRangeSchema = z
  .object({
    from: dateKeySchema,
    to: dateKeySchema,
  })
  .refine((v) => v.from <= v.to, { message: '开始日期不能晚于结束日期' })
  .refine((v) => (Date.parse(v.to) - Date.parse(v.from)) / 86400000 <= 366, { message: '日期范围最多一年' });

// ---------------------------------------------------------------------------
// 成就栏(墙上成就栏 / 像素徽章 / 宝箱)
// ---------------------------------------------------------------------------
export const createAchievementSchema = z.object({
  title: z.string().trim().min(1, '请输入成就内容').max(60, '成就内容最多 60 字'),
});

export const achievementActionSchema = z.object({
  action: z.enum(['light', 'store', 'retrieve', 'hang']),
});
export type AchievementAction = z.infer<typeof achievementActionSchema>;
