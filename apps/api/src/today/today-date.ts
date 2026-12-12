const DAY_MS = 86_400_000;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Hôm nay `YYYY-MM-DD` theo giờ Asia/Ho_Chi_Minh (UTC+7, không có giờ mùa hè). */
export function todayInVietnam(now: Date = new Date()): string {
  return new Date(now.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);
}

/** Ngày `date` lùi hoặc tiến `days` ngày; `date` đã kiểm dạng `YYYY-MM-DD`. */
export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** `n` ngày kết thúc ở `date`, cũ trước: `lastDays("2026-12-11", 3)` là 09, 10, 11/12. */
export function lastDays(date: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftDate(date, i - (n - 1)));
}
