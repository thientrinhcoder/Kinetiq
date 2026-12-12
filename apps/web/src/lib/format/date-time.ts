import { EMPTY_VALUE, VN_LOCALE, VN_TIME_ZONE } from "./constants";

// Mọi phép tính ngày giờ theo Asia/Ho_Chi_Minh, không phụ thuộc múi giờ của máy chạy code.

export type DateInput = Date | number;

/** Thứ trong tuần, tuần bắt đầu Thứ Hai (chỉ số 0 = Thứ Hai). */
export const WEEKDAY_LABELS = [
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
  "Chủ Nhật",
] as const;

export interface VnDateParts {
  year: number;
  month: number;
  day: number;
  /** 1 = Thứ Hai … 7 = Chủ Nhật */
  weekday: number;
  hour: number;
  minute: number;
}

// Việt Nam không dùng giờ mùa hè, độ lệch cố định UTC+7.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const partsFormatter = new Intl.DateTimeFormat(VN_LOCALE, {
  timeZone: VN_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

function toDate(input: DateInput): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Tách ngày giờ theo giờ Việt Nam. Ném RangeError khi ngày không hợp lệ. */
export function getVnDateParts(input: DateInput): VnDateParts {
  const date = toDate(input);
  if (!date) throw new RangeError("Ngày giờ không hợp lệ");
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const { type, value } of partsFormatter.formatToParts(date)) {
    if (type !== "literal") parts[type] = Number(value);
  }
  const year = parts.year ?? 0;
  const month = parts.month ?? 1;
  const day = parts.day ?? 1;
  const utcWeekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return {
    year,
    month,
    day,
    weekday: utcWeekday === 0 ? 7 : utcWeekday,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
  };
}

const pad2 = (value: number) => String(value).padStart(2, "0");

/** Giờ 24h: `22:45`. Không hợp lệ → `—`. */
export function formatTime(input: DateInput): string {
  if (!toDate(input)) return EMPTY_VALUE;
  const { hour, minute } = getVnDateParts(input);
  return `${pad2(hour)}:${pad2(minute)}`;
}

/** Ngày: `14/11/2026`. Không hợp lệ → `—`. */
export function formatDate(input: DateInput): string {
  if (!toDate(input)) return EMPTY_VALUE;
  const { year, month, day } = getVnDateParts(input);
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/** Thứ trong tuần: `Thứ Bảy`, `Chủ Nhật`. Không hợp lệ → `—`. */
export function formatWeekday(input: DateInput): string {
  if (!toDate(input)) return EMPTY_VALUE;
  return WEEKDAY_LABELS[getVnDateParts(input).weekday - 1] ?? EMPTY_VALUE;
}

/** Khoá ngày theo giờ Việt Nam, dạng `2026-11-14`, để gom dữ liệu theo ngày. */
export function toVnDateKey(input: DateInput): string {
  const { year, month, day } = getVnDateParts(input);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** 00:00 giờ Việt Nam của Thứ Hai đầu tuần chứa thời điểm đã cho. */
export function startOfVnWeek(input: DateInput): Date {
  const { year, month, day, weekday } = getVnDateParts(input);
  const vnMidnightAsUtc = Date.UTC(year, month - 1, day) - (weekday - 1) * DAY_MS;
  return new Date(vnMidnightAsUtc - VN_OFFSET_MS);
}

const MINUTES_PER_DAY = 24 * 60;

/**
 * Mốc giờ từ số phút tính từ 00:00 giờ Việt Nam của ngày đang xem (định dạng `clock` của danh mục chỉ số):
 * −30 → `23:30` (tối hôm trước), 1365 → `22:45`, 1470 → `00:30` (sang ngày sau). Làm tròn tới phút gần
 * nhất; không hợp lệ → `—`.
 */
export function formatClock(minutes: number | null | undefined): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return EMPTY_VALUE;
  const wrapped = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad2(Math.floor(wrapped / 60))}:${pad2(wrapped % 60)}`;
}
