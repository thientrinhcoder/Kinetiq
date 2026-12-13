import { TREND_RANGES, type TrendRange } from "@kinetiq/contracts";

/** Tham số URL giữ khoảng xu hướng đang xem (`?khoang=30`), để quay lại màn không mất lựa chọn. */
export const TREND_RANGE_PARAM = "khoang";

/** Khoảng mặc định của bộ chọn `7 ngày | 30 ngày | 90 ngày` (docs/design/charts.md §3). */
export const DEFAULT_TREND_RANGE: TrendRange = 30;

/** Nhãn của bộ chọn: `7 ngày`, `30 ngày`, `90 ngày`. */
export function trendRangeLabel(range: TrendRange): string {
  return `${range} ngày`;
}

/**
 * Khoảng từ query `?khoang=`; thiếu, lặp tham số (lấy giá trị đầu) hay giá trị lạ (`14`, `abc`, `30.5`)
 * quay về 30 để trang không sập.
 */
export function parseTrendRange(raw: string | string[] | undefined | null): TrendRange {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return DEFAULT_TREND_RANGE;
  const parsed = Number(value.trim());
  return TREND_RANGES.find((range) => range === parsed) ?? DEFAULT_TREND_RANGE;
}
