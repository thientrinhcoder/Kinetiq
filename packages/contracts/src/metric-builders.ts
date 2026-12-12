import { LocalDateSchema } from "./common.js";
import {
  INTRADAY_MINUTE_MAX,
  INTRADAY_MINUTE_MIN,
  IntradaySeriesSchema,
  METRIC_CATALOG,
  scalarMetricsForScreen,
  seriesMetricsForScreen,
  type IntradaySeries,
  type MetricCatalogScreen,
  type MetricCode,
  type MetricScreen,
} from "./metric-catalog.js";
import {
  MetricBaselineSchema,
  MetricRangeSchema,
  type MetricBaseline,
  type MetricRange,
  type MetricSeries,
  type MetricValue,
} from "./metrics.js";

// Hàm thuần dựng phần `metrics`, `series` của phản hồi màn Chỉ số và chuẩn hoá chuỗi trong ngày. API,
// worker và fixture dùng chung để mọi nơi cùng một luật: dữ liệu nguồn hỏng (không hữu hạn, chuỗi trùng
// mốc, sai thứ tự, lẻ giây, nhãn rỗng) hạ thành `no_data` của đúng mã đó, không bao giờ làm cả màn trả 500.

/** Độ lệch giờ Việt Nam (UTC+7, không đổi giờ mùa hè), mili giây. */
const VN_OFFSET_MS = 7 * 3_600_000;
const MINUTE_MS = 60_000;

/**
 * Đơn vị mốc thời gian của chuỗi nguồn: `epoch_ms` mili giây từ epoch (Garmin `ts`), `epoch_s` giây từ
 * epoch, `minute` phút đã tính từ 00:00 giờ Việt Nam của ngày đang xem (có thể lẻ). Mốc dạng chuỗi luôn
 * là thời điểm ISO 8601 có độ lệch múi giờ (`2026-12-01T16:55:15Z`), bất kể `unit`.
 */
export type IntradayTimeUnit = "epoch_ms" | "epoch_s" | "minute";

/** Một điểm nguồn `[mốc, giá trị]`; giá trị `null` là khoảng không có mẫu, giá trị khác số bị bỏ. */
export type RawIntradayPoint = readonly [time: number | string, value: unknown];

export interface NormalizeIntradayOptions {
  /** Ngày đang xem `YYYY-MM-DD`; phút tính từ 00:00 giờ Việt Nam của ngày này. */
  date: string;
  /** Mặc định `epoch_ms`. */
  unit?: IntradayTimeUnit;
}

/**
 * Chuẩn hoá chuỗi nguồn thành `IntradaySeries` hợp lệ:
 * - đổi mốc sang phút từ 00:00 giờ Việt Nam của `date`, làm tròn tới phút gần nhất;
 * - bỏ điểm có mốc không đọc được, giá trị không hữu hạn (`NaN`, `Infinity`) hoặc không phải số,
 *   và điểm ngoài −1440…2880 phút;
 * - hai điểm cùng phút sau khi làm tròn: giữ điểm sau (mốc gốc muộn hơn; cùng mốc thì điểm đứng sau);
 * - sắp phút tăng dần.
 * Kết quả luôn qua `IntradaySeriesSchema`. `date` sai dạng là lỗi lập trình: ném `RangeError`.
 */
export function normalizeIntradaySeries(points: ReadonlyArray<RawIntradayPoint>, options: NormalizeIntradayOptions): IntradaySeries {
  if (!LocalDateSchema.safeParse(options.date).success) {
    throw new RangeError(`date phải là YYYY-MM-DD hợp lệ, nhận ${JSON.stringify(options.date)}`);
  }
  const unit = options.unit ?? "epoch_ms";
  const dayStartMs = Date.parse(`${options.date}T00:00:00Z`) - VN_OFFSET_MS;

  const exactMinute = (time: number | string): number | null => {
    if (typeof time === "string") {
      const ms = Date.parse(time);
      return Number.isFinite(ms) ? (ms - dayStartMs) / MINUTE_MS : null;
    }
    if (!Number.isFinite(time)) return null;
    if (unit === "minute") return time;
    const ms = unit === "epoch_s" ? time * 1000 : time;
    return (ms - dayStartMs) / MINUTE_MS;
  };

  const candidates: Array<{ exact: number; minute: number; order: number; value: number | null }> = [];
  points.forEach(([time, value], order) => {
    if (value !== null && (typeof value !== "number" || !Number.isFinite(value))) return;
    const exact = exactMinute(time);
    if (exact === null) return;
    const minute = Math.round(exact);
    if (minute < INTRADAY_MINUTE_MIN || minute > INTRADAY_MINUTE_MAX) return;
    candidates.push({ exact, minute, order, value });
  });

  // Duyệt theo mốc gốc tăng dần để điểm sau ghi đè điểm trước cùng phút.
  candidates.sort((a, b) => a.exact - b.exact || a.order - b.order);
  const byMinute = new Map<number, number | null>();
  for (const c of candidates) byMinute.set(c.minute, c.value);
  // Math.round(-0.4) trả -0; đổi về 0 để JSON và phép so sánh ổn định.
  return [...byMinute.entries()].sort((a, b) => a[0] - b[0]).map(([minute, value]) => [minute === 0 ? 0 : minute, value]);
}

/**
 * Giá trị nguồn của một mã: số (hoặc `null`/vắng là `no_data`), hoặc object chi tiết. `status` chỉ dùng
 * để ép `no_data` hay `unsupported` (mã `supported` mà người dùng chưa từng có giá trị); `ok` do builder
 * tự quyết theo dữ liệu.
 */
export type MetricInput =
  | number
  | null
  | undefined
  | {
      status?: "no_data" | "unsupported";
      value?: number | null;
      text?: string | null;
      range?: MetricRange | null;
      baseline?: MetricBaseline | null;
    };

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function validRange(range: MetricRange | null | undefined): MetricRange | null {
  if (!range || !finite(range.low) || !finite(range.high)) return null;
  return MetricRangeSchema.safeParse(range).success ? { low: range.low, high: range.high } : null;
}

function validBaseline(baseline: MetricBaseline | null | undefined): MetricBaseline | null {
  if (!baseline) return null;
  const parsed = MetricBaselineSchema.safeParse(baseline);
  return parsed.success ? parsed.data : null;
}

function buildMetricValue(code: MetricCode, input: MetricInput): MetricValue {
  const def = METRIC_CATALOG[code];
  const noData: MetricValue = { code, status: "no_data", value: null };
  if (def.support === "unsupported") return { code, status: "unsupported", value: null };
  if (input === undefined || input === null) return noData;
  if (typeof input === "number") {
    // Mã dạng khoảng không nhận một số đơn: không có khoảng là không có dữ liệu.
    return finite(input) && !def.range ? { code, status: "ok", value: input } : noData;
  }
  if (input.status === "unsupported") return { code, status: "unsupported", value: null };
  if (input.status === "no_data") return noData;

  if (def.format === "label") {
    const text = typeof input.text === "string" ? input.text.trim() : "";
    return text.length > 0 ? { code, status: "ok", value: null, text } : noData;
  }
  const value = finite(input.value) ? input.value : null;
  const range = validRange(input.range);
  if (def.range ? range === null : value === null) return noData;
  const out: MetricValue = { code, status: "ok", value };
  if (range) out.range = range;
  const baseline = validBaseline(input.baseline);
  if (baseline) out.baseline = baseline;
  return out;
}

/**
 * `metrics` của phản hồi màn (hoặc chi tiết hoạt động với `screen = "activity"`): đủ mọi mã giá trị đơn
 * của màn theo thứ tự danh mục, mỗi mã một lần. Mã `unsupported` của danh mục luôn `unsupported`; mã vắng,
 * `null`, không hữu hạn, nhãn rỗng hay khoảng hỏng là `no_data`; mã ngoài màn trong `values` bị bỏ qua.
 * Kết quả luôn qua `MetricValueSchema`.
 */
export function buildScreenMetrics(screen: MetricCatalogScreen, values: Partial<Record<MetricCode, MetricInput>>): MetricValue[] {
  return scalarMetricsForScreen(screen).map((code) => buildMetricValue(code, values[code]));
}

/** Chuỗi nguồn của một mã: chuỗi đã qua `normalizeIntradaySeries`, `null`/vắng, hoặc ép trạng thái. */
export type SeriesInput = IntradaySeries | null | undefined | { status: "no_data" | "unsupported" };

/**
 * `series` của phản hồi màn: đủ mọi mã chuỗi của màn theo thứ tự danh mục. Mã `unsupported` của danh mục
 * luôn `unsupported`; chuỗi vắng, rỗng, toàn `null` hoặc không qua `IntradaySeriesSchema` (chưa chuẩn hoá)
 * là `no_data` với `points` rỗng. API gọi `normalizeIntradaySeries` trước rồi truyền vào đây.
 */
export function buildScreenSeries(screen: MetricScreen, series: Partial<Record<MetricCode, SeriesInput>>): MetricSeries[] {
  return seriesMetricsForScreen(screen).map((code): MetricSeries => {
    if (METRIC_CATALOG[code].support === "unsupported") return { code, status: "unsupported", points: [] };
    const input = series[code];
    if (input === undefined || input === null) return { code, status: "no_data", points: [] };
    if (!Array.isArray(input)) return { code, status: input.status, points: [] };
    const parsed = IntradaySeriesSchema.safeParse(input);
    if (!parsed.success || !parsed.data.some((p) => p[1] !== null)) return { code, status: "no_data", points: [] };
    return { code, status: "ok", points: parsed.data };
  });
}
