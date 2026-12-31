import type { TrendBucket, TrendRange } from "@kinetiq/contracts";
import { parseViewedDate } from "@/lib/today/today-date";
import { DEFAULT_TREND_RANGE, parseTrendBucket, parseTrendRange, TREND_BUCKET_PARAM, TREND_BUCKET_SLUGS, TREND_RANGE_PARAM, trendRangeParam } from "./trend-range";

// Tham số URL chung của các màn chi tiết tab Chỉ số (docs/design/metrics-sleep.md mục 1.1):
// `?ngay=YYYY-MM-DD`, `?khoang=7|30|90|365|tat-ca` và `?ky=ngay|tuan|thang|nam`. Hàm thuần, không đọc đồng hồ: trang truyền `today` từ server.

/** Tên tham số ngày trên URL. */
export const DATE_PARAM = "ngay";

type RawSearchParams = Record<string, string | string[] | undefined>;

export type ScreenParams =
  | { kind: "ok"; date: string; range: TrendRange; bucket?: TrendBucket }
  | { kind: "redirect"; href: string };

/**
 * Chuẩn hoá `searchParams` của một màn. `?ngay=` sai dạng, không có thật trên lịch, lặp tham số hoặc ở
 * tương lai thì `redirect` về `pathname` không có `?ngay=` (giữ `?khoang=` hợp lệ), trước khi gọi API.
 * `?khoang=` lạ về 30 và không chuyển hướng.
 */
export function resolveScreenParams(pathname: string, params: RawSearchParams, today: string): ScreenParams {
  const range = parseTrendRange(params[TREND_RANGE_PARAM]);
  const bucket = parseTrendBucket(params[TREND_BUCKET_PARAM], range);
  const viewed = parseViewedDate(params[DATE_PARAM], today);
  if (viewed.kind === "redirect") {
    const keepRange = hasExplicitRange(params[TREND_RANGE_PARAM]);
    return { kind: "redirect", href: screenHref(pathname, { date: today, today, range: keepRange ? range : undefined, bucket }) };
  }
  return { kind: "ok", date: viewed.date, range, bucket };
}

/** `?khoang=` có mặt và là một khoảng hợp lệ (`parseTrendRange` cho 30 cả khi thiếu lẫn khi lạ). */
function hasExplicitRange(raw: string | string[] | undefined): boolean {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return false;
  return value.trim() === trendRangeParam(parseTrendRange(value));
}

export interface ScreenHrefOptions {
  /** Ngày đang xem; bằng `today` thì không ghi `?ngay=`. */
  date: string;
  today: string;
  /** Khoảng xu hướng; bằng 30 (mặc định) hoặc thiếu thì không ghi `?khoang=`. */
  range?: TrendRange;
  /** Kỳ gộp đã chọn; thiếu là tự chọn, không ghi `?ky=`. */
  bucket?: TrendBucket;
}

/** `/chi-so/giac-ngu`, `/chi-so/giac-ngu?ngay=2026-12-01`, `…?ngay=2026-12-01&khoang=7`; luôn giữ cả hai tham số khi cần. */
export function screenHref(pathname: string, { date, today, range, bucket }: ScreenHrefOptions): string {
  const params = new URLSearchParams();
  if (date !== today) params.set(DATE_PARAM, date);
  if (range !== undefined && range !== DEFAULT_TREND_RANGE) params.set(TREND_RANGE_PARAM, trendRangeParam(range));
  if (bucket !== undefined) params.set(TREND_BUCKET_PARAM, TREND_BUCKET_SLUGS[bucket]);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
