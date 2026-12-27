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
