import { prisma } from '../db';

// ---------------------------------------------------------------------------
// 8 维学习指标定义(文档 3.6)
// ---------------------------------------------------------------------------
export const DIMENSIONS = [
  { key: 'focus_duration', label: '专注时长', example: 'min(实际分钟 / 60, 1) × 100' },
  { key: 'completion_rate', label: '专注完成率', example: 'min(实际分钟 / 计划分钟, 1) × 100' },
  { key: 'streak_days', label: '连续学习天数', example: 'min(连续学习天数 / 7, 1) × 100' },
  { key: 'task_completion', label: '任务完成度', example: '完成任务数 / 计划任务数 × 100' },
  { key: 'focus_segments', label: '专注段数', example: 'min(专注段数 / 6, 1) × 100' },
  { key: 'review_frequency', label: '复盘频率', example: '有复盘天数 / 学习天数 × 100' },
  { key: 'knowledge_output', label: '知识产出', example: 'min(笔记字数 / 1000, 1) × 100' },
  { key: 'regularity', label: '学习规律', example: '稳定时段按时开始次数 / 总次数 × 100' },
] as const;

export type DimensionKey = (typeof DIMENSIONS)[number]['key'];

// ---------------------------------------------------------------------------
// 通用小工具
// ---------------------------------------------------------------------------
export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 本地日期键:yyyy-mm-dd(连续打卡按服务器本地时区的自然日计算) */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** 夜间学习判定:开始时间在 18:00–05:59 之间视为夜间(文档"待确认项"采用开始时间口径) */
export function isNightTime(d: Date): boolean {
  const h = d.getHours();
  return h >= 18 || h < 6;
}

/** 出现次数最多的小时(并列时取较早的小时) */
function modeOfHours(hours: number[]): number {
  if (hours.length === 0) return 0;
  const counts = new Map<number, number>();
  for (const h of hours) counts.set(h, (counts.get(h) ?? 0) + 1);
  let best = hours[0];
  let bestCount = -1;
  for (const [h, c] of [...counts.entries()].sort((a, b) => a[0] - b[0])) {
    if (c > bestCount) {
      best = h;
      bestCount = c;
    }
  }
  return best;
}

/**
 * 连续学习天数(截至 today):
 * - 今天已有学习记录:从今天往前连续计数;
 * - 今天还没学:从昨天往前连续计数(今天尚未结束,不打断连续)。
 */
export function computeStreak(studyDates: Set<string>, today: Date = new Date()): number {
  let cursor = startOfDay(today);
  if (!studyDates.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  while (studyDates.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

// ---------------------------------------------------------------------------
// 单次自习的 8 维指标(结束自习时计算并写入 session_metrics)
// ---------------------------------------------------------------------------
export interface SessionMetricsInput {
  startAt: Date;
  endAt: Date;
  plannedMinutes: number;
  actualMinutes: number;
  tasksPlanned: number;
  tasksDone: number;
  focusSegments: number;
  hasReview: boolean;
  noteWords: number;
}

export interface MetricContext {
  /** 该用户所有学习日期(含本次),用于计算连续学习天数 */
  studyDates: Set<string>;
  /** 该用户所有自习开始小时(含本次),用于判断稳定时段 */
  startHours: number[];
}

export interface MetricRecord {
  dimension: DimensionKey;
  rawValue: number;
  score: number;
}

export function buildMetricContext(allStarts: Date[]): MetricContext {
  return {
    studyDates: new Set(allStarts.map((d) => dayKey(d))),
    startHours: allStarts.map((d) => d.getHours()),
  };
}

/** 读取历史记录 + 本次开始时间,构造指标计算上下文 */
export async function loadMetricContext(userId: string, currentStartAt: Date): Promise<MetricContext> {
  const history = await prisma.studySession.findMany({
    where: { userId, status: 'finished' },
    select: { startAt: true },
  });
  return buildMetricContext([...history.map((h) => h.startAt), currentStartAt]);
}

/**
 * 计算单次自习的 8 维指标(score 归一化到 0–100):
 * - 专注时长:实际分钟 / 60(单次专注基准 60 分钟)
 * - 专注完成率:实际分钟 / 计划分钟(上限 100)
 * - 连续学习天数:截至本次学习日的连续打卡天数 / 7
 * - 任务完成度:完成任务数 / 计划任务数(未设计划但有完成按 100)
 * - 专注段数:专注段 / 6
 * - 复盘频率:本次是否写了复盘(是 100 / 否 0)
 * - 知识产出:笔记字数 / 1000
 * - 学习规律:开始小时是否落在稳定时段(众数小时 ±1h)
 */
export function computeSessionMetrics(s: SessionMetricsInput, ctx: MetricContext): MetricRecord[] {
  const planned = Math.max(1, s.plannedMinutes);
  const actualRatio = round2(s.actualMinutes / planned);
  const streak = computeStreak(ctx.studyDates, s.startAt);
  const hour = s.startAt.getHours();
  const stableHour = modeOfHours(ctx.startHours);

  const taskRaw = s.tasksPlanned > 0 ? round2(s.tasksDone / s.tasksPlanned) : s.tasksDone > 0 ? 1 : 0;
  const taskScore = s.tasksPlanned > 0 ? clampScore((s.tasksDone / s.tasksPlanned) * 100) : s.tasksDone > 0 ? 100 : 0;

  return [
    { dimension: 'focus_duration', rawValue: s.actualMinutes, score: round1(clampScore((s.actualMinutes / 60) * 100)) },
    { dimension: 'completion_rate', rawValue: actualRatio, score: round1(clampScore(actualRatio * 100)) },
    { dimension: 'streak_days', rawValue: streak, score: round1(clampScore((streak / 7) * 100)) },
    { dimension: 'task_completion', rawValue: taskRaw, score: round1(taskScore) },
    { dimension: 'focus_segments', rawValue: s.focusSegments, score: round1(clampScore((s.focusSegments / 6) * 100)) },
    { dimension: 'review_frequency', rawValue: s.hasReview ? 1 : 0, score: s.hasReview ? 100 : 0 },
    { dimension: 'knowledge_output', rawValue: s.noteWords, score: round1(clampScore((s.noteWords / 1000) * 100)) },
    { dimension: 'regularity', rawValue: hour, score: Math.abs(hour - stableHour) <= 1 ? 100 : 0 },
  ];
}

// ---------------------------------------------------------------------------
// 雷达图聚合(基于全部历史已结束的自习记录,不限制时间范围)
// ---------------------------------------------------------------------------
export interface RadarDimension {
  key: DimensionKey;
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

export interface RadarResult {
  empty: boolean;
  dimensions: RadarDimension[];
  summary: RadarSummary;
}

function emptySummary(): RadarSummary {
  return {
    sessionCount: 0,
    totalMinutes: 0,
    studyDays: 0,
    currentStreak: 0,
    avgCompletion: 0,
    totalNoteWords: 0,
    stableHour: null,
  };
}

/**
 * 全历史聚合规则(不限制时间范围):
 * - 专注时长 / 专注完成率 / 专注段数:历史上每次自习该维度得分的平均值
 * - 连续学习天数:截至今天的当前连续打卡天数 / 7
 * - 任务完成度:历史上总完成数 / 总计划数(未设计划但有完成按 100)
 * - 复盘频率:历史上有复盘的天数 / 学习天数
 * - 知识产出:历史上总笔记字数 / (学习天数 × 1000),上限 100
 * - 学习规律:历史上开始小时众数 ±1h 视为稳定时段,按时次数占比
 */
export async function buildRadar(userId: string): Promise<RadarResult> {
  const now = new Date();

  const sessions = await prisma.studySession.findMany({
    where: { userId, status: 'finished' },
    include: { metrics: true },
    orderBy: { startAt: 'asc' },
  });

  if (sessions.length === 0) {
    return {
      empty: true,
      dimensions: DIMENSIONS.map((d) => ({ key: d.key, label: d.label, score: 0, example: d.example })),
      summary: emptySummary(),
    };
  }

  const scoreOf = (session: (typeof sessions)[number], key: DimensionKey): number =>
    session.metrics.find((m) => m.dimension === key)?.score ?? 0;
  const avg = (values: number[]): number => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
  const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

  // 1/2/5:取每次自习得分的平均值
  const focusDuration = avg(sessions.map((s) => scoreOf(s, 'focus_duration')));
  const completionRate = avg(sessions.map((s) => scoreOf(s, 'completion_rate')));
  const focusSegments = avg(sessions.map((s) => scoreOf(s, 'focus_segments')));

  // 3:当前连续学习天数(基于全部历史)
  const currentStreak = computeStreak(new Set(sessions.map((s) => dayKey(s.startAt))), now);
  const streakDays = clampScore((currentStreak / 7) * 100);

  // 4:任务完成度(全部历史汇总)
  const totalPlanned = sum(sessions.map((s) => s.tasksPlanned));
  const totalDone = sum(sessions.map((s) => s.tasksDone));
  const taskCompletion = totalPlanned > 0 ? clampScore((totalDone / totalPlanned) * 100) : totalDone > 0 ? 100 : 0;

  // 6:复盘频率(按自然日去重)
  const dayReviewed = new Map<string, boolean>();
  for (const s of sessions) {
    const key = dayKey(s.startAt);
    dayReviewed.set(key, (dayReviewed.get(key) ?? false) || s.hasReview);
  }
  const studyDays = dayReviewed.size;
  const reviewedDays = [...dayReviewed.values()].filter(Boolean).length;
  const reviewFrequency = studyDays > 0 ? (reviewedDays / studyDays) * 100 : 0;

  // 7:知识产出(每个学习日 1000 字封顶)
  const totalNoteWords = sum(sessions.map((s) => s.noteWords));
  const knowledgeOutput = studyDays > 0 ? clampScore((totalNoteWords / (studyDays * 1000)) * 100) : 0;

  // 8:学习规律(稳定时段众数小时 ±1h)
  const hours = sessions.map((s) => s.startAt.getHours());
  const stableHour = modeOfHours(hours);
  const onTime = hours.filter((h) => Math.abs(h - stableHour) <= 1).length;
  const regularity = (onTime / sessions.length) * 100;

  const scoreMap: Record<DimensionKey, number> = {
    focus_duration: round1(focusDuration),
    completion_rate: round1(completionRate),
    streak_days: round1(streakDays),
    task_completion: round1(taskCompletion),
    focus_segments: round1(focusSegments),
    review_frequency: round1(reviewFrequency),
    knowledge_output: round1(knowledgeOutput),
    regularity: round1(regularity),
  };

  return {
    empty: false,
    dimensions: DIMENSIONS.map((d) => ({ key: d.key, label: d.label, score: scoreMap[d.key], example: d.example })),
    summary: {
      sessionCount: sessions.length,
      totalMinutes: sum(sessions.map((s) => s.actualMinutes)),
      studyDays,
      currentStreak,
      avgCompletion: round1(completionRate),
      totalNoteWords,
      stableHour,
    },
  };
}
