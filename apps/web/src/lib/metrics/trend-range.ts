import { LONG_TREND_RANGES, TREND_BUCKETS, TREND_RANGES, defaultTrendBucket, type TrendBucket, type TrendRange, type TrendResponse } from "@kinetiq/contracts";

/** Tham số URL giữ khoảng xu hướng đang xem (`?khoang=30`), để quay lại màn không mất lựa chọn. */
export const TREND_RANGE_PARAM = "khoang";
/** Tham số URL giữ kỳ gộp người dùng tự chọn (`?ky=tuan`); thiếu là tự chọn theo khoảng. */
export const TREND_BUCKET_PARAM = "ky";

/** Khoảng mặc định của bộ chọn khoảng (docs/design/charts.md §3). */
export const DEFAULT_TREND_RANGE: TrendRange = 30;

/** Các khoảng của bộ chọn, ngắn trước. */
export const TREND_RANGE_OPTIONS: ReadonlyArray<TrendRange> = [...TREND_RANGES, ...LONG_TREND_RANGES];

/** Giá trị trên URL: `7`, `30`, `90`, `365`, `tat-ca`. */
export const trendRangeParam = (range: TrendRange): string => (range === "all" ? "tat-ca" : String(range));

/** Nhãn của bộ chọn: `7 ngày`, `30 ngày`, `90 ngày`, `1 năm`, `Tất cả`. */
export function trendRangeLabel(range: TrendRange): string {
  if (range === "all") return "Tất cả";
  return range === 365 ? "1 năm" : `${range} ngày`;
}

/** Khoảng nằm giữa câu: `30 ngày`, `1 năm`, `tất cả thời gian`. */
export function trendRangePhrase(range: TrendRange): string {
  return range === "all" ? "tất cả thời gian" : trendRangeLabel(range);
}

/**
 * Khoảng từ query `?khoang=`; thiếu, lặp tham số (lấy giá trị đầu) hay giá trị lạ (`14`, `abc`, `30.5`)
 * quay về 30 để trang không sập.
 */
export function parseTrendRange(raw: string | string[] | undefined | null): TrendRange {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return TREND_RANGE_OPTIONS.find((range) => trendRangeParam(range) === value?.trim()) ?? DEFAULT_TREND_RANGE;
}

export const TREND_BUCKET_SLUGS: Readonly<Record<TrendBucket, string>> = { day: "ngay", week: "tuan", month: "thang", year: "nam" };
export const TREND_BUCKET_LABELS: Readonly<Record<TrendBucket, string>> = { day: "Ngày", week: "Tuần", month: "Tháng", year: "Năm" };
/** Tên kỳ khi đếm: `3 tuần không có dữ liệu`. */
export const TREND_BUCKET_NOUNS: Readonly<Record<TrendBucket, string>> = { day: "ngày", week: "tuần", month: "tháng", year: "năm" };

const BUCKET_DAYS: Readonly<Record<TrendBucket, number>> = { day: 1, week: 7, month: 30, year: 365 };
/** Quá số cột này thì cột hẹp hơn 2px trên iPhone 402 và đè lên nhau. */
const MAX_TREND_POINTS = 120;

/** Kỳ vẽ được trong `days` ngày: ít nhất hai kỳ đủ và không quá nhiều cột. */
export function trendBucketFits(bucket: TrendBucket, days: number): boolean {
  return days >= 2 * BUCKET_DAYS[bucket] && days / BUCKET_DAYS[bucket] <= MAX_TREND_POINTS;
}

/**
 * `true` khi xu hướng `Tất cả` vừa tải có quá nhiều cột ở kỳ đã xin. Số ngày của `Tất cả` chỉ biết từ phản hồi nên
 * không kiểm được lúc đọc URL.
 */
export function trendTooDense(trend: Pick<TrendResponse, "range" | "bucket" | "from" | "end">): boolean {
  if (trend.range !== "all" || !trend.bucket || !trend.from) return false;
  const days = (Date.parse(trend.end) - Date.parse(trend.from)) / 86_400_000 + 1;
  return days / BUCKET_DAYS[trend.bucket] > MAX_TREND_POINTS;
}

/** Bộ chọn kỳ chỉ có nghĩa từ 90 ngày; 7 và 30 ngày luôn theo ngày. */
export const hasTrendBuckets = (range: TrendRange): boolean => range !== 7 && range !== 30;

/** Kỳ mặc định khi biết trước số ngày; `all` chỉ biết khi có dữ liệu nên là null. */
export const autoTrendBucket = (range: TrendRange): TrendBucket | null => (range === "all" ? null : defaultTrendBucket(range));

/** Kỳ từ query `?ky=`; giá trị lạ hoặc không vẽ được trong khoảng thì bỏ, để API tự chọn. */
export function parseTrendBucket(raw: string | string[] | undefined | null, range: TrendRange): TrendBucket | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const bucket = TREND_BUCKETS.find((b) => TREND_BUCKET_SLUGS[b] === value?.trim());
  if (bucket === undefined || !hasTrendBuckets(range)) return undefined;
  return range === "all" || trendBucketFits(bucket, range) ? bucket : undefined;
}
