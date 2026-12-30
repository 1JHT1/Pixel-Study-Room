// 时间格式化工具(自习计时、历史记录时间)

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** 秒数 -> HH:MM:SS */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${pad2(h)}:${pad2(m)}:${pad2(s % 60)}`;
}

/** ISO 时间 -> YYYY-MM-DD HH:mm */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 小时数 -> HH:00 */
export function formatHour(hour: number): string {
  return `${pad2(hour)}:00`;
}

// ---------------------------------------------------------------------------
// 日历 / 每日任务(墙上日历弹窗)
// ---------------------------------------------------------------------------

/** 星期名称,索引同 Date.getDay()(0=周日) */
export const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

/** Date -> 本地日期 YYYY-MM-DD */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 月份元信息(month 为 0-11):天数、首日相对周一的偏移(0=周一)与起止日期 */
export function monthRange(year: number, month: number) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  return {
    daysInMonth,
    firstWeekday,
    from: `${year}-${pad2(month + 1)}-01`,
    to: `${year}-${pad2(month + 1)}-${pad2(daysInMonth)}`,
  };
}

/** YYYY-MM-DD -> M月D日 周X */
export function formatDateLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return key;
  return `${m}月${d}日 ${WEEKDAY_LABELS[dt.getDay()]}`;
}

/** YYYY-MM-DD 加减天数(按本地日历计算,如 -1 得到前一天) */
export function shiftDateKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return toDateKey(new Date(y, m - 1, d + days));
}

/** ISO 时间 -> HH:mm(任务完成时间) */
export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
