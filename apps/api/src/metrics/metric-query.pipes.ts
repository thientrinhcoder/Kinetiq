import { HttpStatus, type PipeTransform } from "@nestjs/common";
import {
  LocalDateSchema,
  METRIC_CATALOG,
  METRIC_SCREENS,
  LONG_TREND_RANGES,
  TREND_BUCKETS,
  TREND_RANGES,
  isMetricCode,
  type ErrorDetail,
  type MetricCode,
  type MetricScreen,
  type TrendBucket,
  type TrendRange,
} from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";
import { SCORE_DATE_MESSAGE } from "../scores/score-date.pipe.js";
import { FUTURE_DATE_MESSAGE } from "../today/today-date.pipe.js";
import { todayInVietnam } from "../today/today-date.js";

export const SCREEN_MESSAGE = `Màn phải là một trong: ${METRIC_SCREENS.join(", ")}.`;
export const METRIC_MISSING_MESSAGE = "Thiếu mã chỉ số (metric).";
export const METRIC_UNKNOWN_MESSAGE = "Mã chỉ số không có trong danh mục.";
export const METRIC_NO_TREND_MESSAGE = "Chỉ số này không có biểu đồ xu hướng.";
export const RANGE_MESSAGE = "Khoảng xu hướng phải là 7, 30, 90, 365 ngày hoặc all (tất cả).";
export const BUCKET_MESSAGE = "Kỳ gộp (bucket) phải là day, week, month hoặc year.";

function invalid(details: ErrorDetail[]): ApiException {
  return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", details);
}

const isScreen = (value: unknown): value is MetricScreen => typeof value === "string" && (METRIC_SCREENS as readonly string[]).includes(value);

/** Tham số `:screen` của `GET /api/metrics/:screen`; màn lạ là `400 VALIDATION_FAILED` (path `screen`). */
export class MetricScreenPipe implements PipeTransform<unknown, MetricScreen> {
  transform(value: unknown): MetricScreen {
    if (isScreen(value)) return value;
    throw invalid([{ path: "screen", message: SCREEN_MESSAGE }]);
  }
}

/**
 * Kiểm một ngày query (`date`, `end`): bỏ trống là hôm nay giờ Việt Nam; sai dạng hay ở tương lai trả lỗi
 * tiếng Việt như `GET /api/today`. Trả `null` kèm lỗi khi sai.
 */
export function checkQueryDate(value: unknown, path: string, now: Date): { date: string | null; error: ErrorDetail | null } {
  const today = todayInVietnam(now);
  if (value === undefined) return { date: today, error: null };
  const parsed = LocalDateSchema.safeParse(value);
  if (!parsed.success) return { date: null, error: { path, message: SCORE_DATE_MESSAGE } };
  if (parsed.data > today) return { date: null, error: { path, message: FUTURE_DATE_MESSAGE } };
  return { date: parsed.data, error: null };
}

/** Query `date` của màn Chỉ số: cùng luật với `GET /api/today`. */
export class MetricDatePipe implements PipeTransform<unknown, string> {
  constructor(private readonly now: () => Date = () => new Date()) {}

  transform(value: unknown): string {
    const { date, error } = checkQueryDate(value, "date", this.now());
    if (error || date === null) throw invalid([error ?? { path: "date", message: SCORE_DATE_MESSAGE }]);
    return date;
  }
}

export interface TrendParams {
  metric: MetricCode;
  range: TrendRange;
  bucket?: TrendBucket;
  end: string;
}

/**
 * Query `GET /api/metrics/trend?metric=&range=&bucket=&end=`: `metric` phải có trong danh mục và có xu hướng;
 * `range` là 7, 30, 90, 365 hoặc `all`; `bucket` bỏ trống được; `end` như query `date` (bỏ trống là hôm nay). Gom mọi lỗi vào một `400`.
 */
export class TrendQueryPipe implements PipeTransform<unknown, TrendParams> {
  constructor(private readonly now: () => Date = () => new Date()) {}

  transform(value: unknown): TrendParams {
    const query = value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
    const details: ErrorDetail[] = [];

    const metric = query.metric;
    let code: MetricCode | null = null;
    if (metric === undefined || metric === "") details.push({ path: "metric", message: METRIC_MISSING_MESSAGE });
    else if (typeof metric !== "string" || !isMetricCode(metric)) details.push({ path: "metric", message: METRIC_UNKNOWN_MESSAGE });
    else if (!METRIC_CATALOG[metric].trend) details.push({ path: "metric", message: METRIC_NO_TREND_MESSAGE });
    else code = metric;

    const rangeText = query.range;
    const validRange = [...TREND_RANGES, ...LONG_TREND_RANGES].find((r) => String(r) === rangeText) ?? null;
    if (validRange === null) details.push({ path: "range", message: RANGE_MESSAGE });

    const bucket = TREND_BUCKETS.find((b) => b === query.bucket);
    if (query.bucket !== undefined && bucket === undefined) details.push({ path: "bucket", message: BUCKET_MESSAGE });

    const { date: end, error } = checkQueryDate(query.end, "end", this.now());
    if (error) details.push(error);

    if (details.length > 0 || code === null || validRange === null || end === null) throw invalid(details);
    return { metric: code, range: validRange, ...(bucket ? { bucket } : {}), end };
  }
}
