// Giờ chạy của việc nạp thêm lịch sử cũ: mỗi đêm một phần trong khung 23:00–05:00 giờ Việt Nam, để lời gọi Garmin
// rải đều nhiều đêm và không chen vào lúc người dùng mở app.
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const VN_OFFSET_MS = 7 * HOUR_MS;

export const NIGHT_START_HOUR = 23;
export const NIGHT_END_HOUR = 5;
/** Giờ bắt đầu của mỗi người lệch nhau trong 90 phút đầu khung đêm. */
const SPREAD_MINUTES = 90;

export function isNight(at: Date): boolean {
  const hour = new Date(at.getTime() + VN_OFFSET_MS).getUTCHours();
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;
}

/** Số phút lệch cố định của một người, suy từ mã người dùng. */
export function nightOffsetMinutes(userId: string): number {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % SPREAD_MINUTES;
}

/** Giờ bắt đầu khung đêm kế tiếp của người đó, luôn sau `after`. */
export function nextNightStart(after: Date, userId: string): Date {
  const local = after.getTime() + VN_OFFSET_MS;
  const midnight = local - (local % DAY_MS);
  const start = midnight + NIGHT_START_HOUR * HOUR_MS + nightOffsetMinutes(userId) * 60_000 - VN_OFFSET_MS;
  return new Date(start > after.getTime() ? start : start + DAY_MS);
}

/** `at` nếu đang trong khung đêm, ngược lại là đầu khung đêm kế tiếp. */
export function nightRunAt(at: Date, userId: string): Date {
  return isNight(at) ? at : nextNightStart(at, userId);
}
