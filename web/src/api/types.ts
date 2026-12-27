// 前后端统一 API 类型定义(与 server/src/validation.ts、serializers.ts 对应)

export type ThemeName = 'day' | 'night';

export interface AvatarConfig {
  skin: 'light' | 'medium' | 'dark';
  hair: 'short' | 'long' | 'curly' | 'bun';
  hairColor: 'black' | 'brown' | 'blonde' | 'pink' | 'blue';
  top: 'tshirt' | 'hoodie' | 'shirt';
  bottom: 'pants' | 'skirt';
  accessory: 'none' | 'glasses' | 'headphones' | 'hat';
  expression: 'normal' | 'happy' | 'focused';
}

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: 'light',
  hair: 'short',
  hairColor: 'black',
  top: 'tshirt',
  bottom: 'pants',
  accessory: 'none',
  expression: 'normal',
};

export interface User {
  id: string;
  username: string;
  email: string;
  themePref: ThemeName;
  defaultAvatarId: string | null;
  createdAt: string;
}

export interface AvatarData {
  id: string;
  config: AvatarConfig;
  isDefault: boolean;
  createdAt: string;
}

export interface Metric {
  dimension: string;
  rawValue: number;
  score: number;
}

export interface StudySession {
  id: string;
  userId: string;
  seatId: string;
  avatarConfig: AvatarConfig;
  startAt: string;
  endAt: string | null;
  plannedMinutes: number;
  actualMinutes: number;
  goalText: string;
  tasksPlanned: number;
  tasksDone: number;
  focusSegments: number;
  hasReview: boolean;
  noteWords: number;
  noteText: string;
  isNight: boolean;
  status: 'active' | 'finished';
  metrics?: Metric[];
}

/** 每日任务(自习室墙上日历):按本地日期 YYYY-MM-DD 归档 */
export interface DailyTask {
  id: string;
  /** 用户本地日期 YYYY-MM-DD */
  date: string;
  title: string;
  done: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface SeatOccupant {
  sessionId: string;
  userId: string;
  username: string;
  avatarConfig: AvatarConfig;
  isSelf: boolean;
  startAt: string;
}

export interface SeatState {
  id: string;
  tableId: string;
  side: 'left' | 'right';
  index: number;
  occupied: SeatOccupant | null;
}

export interface RoomLayout {
  seats: SeatState[];
  myActiveSession: { sessionId: string; seatId: string } | null;
  serverTime: string;
}

/** 成就栏可挂徽章位:2 行 × 5 列共 10 个 */
export const ACHIEVEMENT_BOARD_SLOTS = 10;
/** 成就栏右下角宝箱初始容量 */
export const ACHIEVEMENT_CHEST_CAPACITY = 100;

/** 成就徽章:创建时随机生成 10 种像素徽章之一;lit 点亮 / stored 存放于宝箱 / slot 挂载槽位 0..9 */
export interface Achievement {
  id: string;
  title: string;
  badgeType: number;
  lit: boolean;
  litAt: string | null;
  stored: boolean;
  slot: number | null;
  createdAt: string;
}

export interface RadarDimension {
  key: string;
  label: string;
  score: number;
  example: string;
}

export interface RadarSummary {
  sessionCount: number;
  totalMinutes: number;
  studyDays: number;
  currentStreak: number;
  avgCompletion: number;
  totalNoteWords: number;
  stableHour: number | null;
}

export interface RadarData {
  empty: boolean;
  dimensions: RadarDimension[];
  summary: RadarSummary;
}

export interface MeResponse {
  user: User | null;
  avatar: AvatarData | null;
  activeSession: StudySession | null;
}
