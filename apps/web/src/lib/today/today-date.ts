import { LocalDateSchema } from "@kinetiq/contracts";
import { formatWeekday, toVnDateKey } from "@/lib/format";

// Ngày đang xem của màn Hôm nay: đọc `?ngay=`, dựng nhãn và liên kết của bộ chọn ngày.
// Hàm thuần theo giờ Asia/Ho_Chi_Minh, không phụ thuộc múi giờ của máy chạy.

const DAY_MS = 24 * 60 * 60 * 1000;

/** Hôm nay theo giờ Việt Nam, dạng `2026-12-11`. */
export function currentVnDate(now: number = Date.now()): string {
  return toVnDateKey(now);
}

/** Ngày `YYYY-MM-DD` cộng `days` ngày (âm là lùi), qua tháng và năm đúng lịch. */
export function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS).toISOString().slice(0, 10);
}

export type ViewedDate = { kind: "ok"; date: string } | { kind: "redirect" };

/**
 * `?ngay=` thành ngày đang xem. Thiếu tham số là hôm nay. Sai dạng, không có thật trên lịch, lặp tham số
 * hoặc ở tương lai thì `redirect` (trang chuyển về `/` trước khi gọi API).
 */
export function parseViewedDate(raw: string | string[] | undefined, today: string): ViewedDate {
  if (raw === undefined) return { kind: "ok", date: today };
  if (typeof raw !== "string" || !LocalDateSchema.safeParse(raw).success || raw > today) {
    return { kind: "redirect" };
  }
  return { kind: "ok", date: raw };
}

/** Mốc ngày giữa trưa giờ Việt Nam, để lấy thứ trong tuần mà không lệch múi giờ. */
function noonOf(date: string): Date {
  return new Date(`${date}T12:00:00+07:00`);
}

function dayMonth(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** `Hôm nay, 11/12` · `Hôm qua, 10/12` · `Thứ Tư, 09/12` · năm khác `Thứ Tư, 31/12/2025`. */
export function dateLabel(date: string, today: string): string {
  if (date === today) return `Hôm nay, ${dayMonth(date)}`;
  if (date === shiftDate(today, -1)) return `Hôm qua, ${dayMonth(date)}`;
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  const shown = sameYear ? dayMonth(date) : `${dayMonth(date)}/${date.slice(0, 4)}`;
  return `${formatWeekday(noonOf(date))}, ${shown}`;
}

const SHORT_WEEKDAYS: Readonly<Record<string, string>> = {
  "Thứ Hai": "T2",
  "Thứ Ba": "T3",
  "Thứ Tư": "T4",
  "Thứ Năm": "T5",
  "Thứ Sáu": "T6",
  "Thứ Bảy": "T7",
  "Chủ Nhật": "CN",
};

/**
 * Nhãn gọn cho chỗ hẹp: `Hôm nay` · `Hôm qua` · `T3, 01/12` · `CN, 06/12` · năm khác `T4, 31/12/2025`.
 * Mọi chữ đều nhận ra được từ nhãn đầy đủ của `dateLabel`.
 */
export function dateLabelShort(date: string, today: string): string {
  if (date === today) return "Hôm nay";
  if (date === shiftDate(today, -1)) return "Hôm qua";
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  const shown = sameYear ? dayMonth(date) : `${dayMonth(date)}/${date.slice(0, 4)}`;
  return `${SHORT_WEEKDAYS[formatWeekday(noonOf(date))] ?? formatWeekday(noonOf(date))}, ${shown}`;
}

/** Tên đọc của ngày kề: `Thứ Năm 10/12`. */
export function spokenDate(date: string): string {
  return `${formatWeekday(noonOf(date))} ${dayMonth(date)}`;
}

/** Hôm nay là `/`, ngày khác là `/?ngay=2026-12-10`; `extra` giữ tham số như `kich-ban`. */
export function dateHref(date: string, today: string, extra?: Record<string, string>): string {
  const params = new URLSearchParams();
  if (date !== today) params.set("ngay", date);
  for (const [key, value] of Object.entries(extra ?? {})) params.set(key, value);
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

/** Nhãn `h2` của thẻ khuyến nghị: `Khuyến nghị hôm nay`, `Khuyến nghị hôm qua`, `Khuyến nghị ngày 09/12`. */
export function recommendationHeading(date: string, today: string): string {
  if (date === today) return "Khuyến nghị hôm nay";
  if (date === shiftDate(today, -1)) return "Khuyến nghị hôm qua";
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return `Khuyến nghị ngày ${dayMonth(date)}${sameYear ? "" : `/${date.slice(0, 4)}`}`;
}
