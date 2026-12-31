// Số cho trợ lý: chữ hiện giống hệt màn hình (`7g12p`, `58 nhịp/phút`, `8.432 bước`). Mô hình chỉ chép lại chữ này và bộ
// kiểm số so câu trả lời với nó, nên công cụ không trả số trần.
import { METRIC_CATALOG, type AdviceFigure, type MetricCode, type MetricFormat, type MetricValue } from "@kinetiq/contracts";

const MINUS = "\u2212";
const DAY_MINUTES = 1440;

const FIXED_UNITS: Partial<Record<MetricFormat, string>> = {
  steps: "bước",
  bpm: "nhịp/phút",
  brpm: "nhịp thở/phút",
  ms: "ms",
  kcal: "kcal",
  percent: "%",
  distance: "km",
};
const FRACTIONS: Partial<Record<MetricFormat, number>> = { decimal1: 1, decimal2: 2, brpm: 1, distance: 1 };
/** Đơn vị của `AdviceFigure.unit`; định dạng khác để `null`, đơn vị đã nằm trong `display`. */
const FIGURE_UNITS: Partial<Record<MetricFormat, string>> = {
  percent: "pct",
  ms: "ms",
  bpm: "bpm",
  duration: "min",
  clock: "clock",
  steps: "steps",
};

export function formatNumber(value: number, digits = 0, signed = false): string {
  return new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    roundingMode: "halfExpand",
    signDisplay: signed ? "exceptZero" : "negative",
  } as Intl.NumberFormatOptions)
    .format(value)
    .replace("-", MINUS);
}

/** 432 phút → `7g12p`, 45 → `45p`. */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  return hours === 0 ? `${total}p` : `${hours}g${String(total % 60).padStart(2, "0")}p`;
}

function formatDurationDelta(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded === 0) return "0p";
  return `${rounded > 0 ? "+" : MINUS}${formatDuration(Math.abs(rounded))}`;
}

function formatClock(minutes: number): string {
  const wrapped = ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

const withUnit = (text: string, unit: string | null): string => (unit === null ? text : unit === "%" ? `${text}%` : `${text} ${unit}`);
const unitOf = (code: MetricCode): string | null => FIXED_UNITS[METRIC_CATALOG[code].format] ?? METRIC_CATALOG[code].unit;
const minutesOf = (code: MetricCode, value: number): number => (METRIC_CATALOG[code].unit === "giây" ? value / 60 : value);
const shown = (code: MetricCode, value: number): number => (METRIC_CATALOG[code].format === "distance" ? value / 1000 : value);

/** Giá trị theo danh mục chỉ số: `58 ms`, `7g12p`, `22:47`, `72%`, `5:32/km`. */
export function formatMetric(code: MetricCode, value: number): string {
  const { format } = METRIC_CATALOG[code];
  switch (format) {
    case "duration":
      return formatDuration(minutesOf(code, value));
    case "clock":
      return formatClock(value);
    case "pace": {
      if (value <= 0) return "chưa có";
      const seconds = Math.round(1000 / value);
      return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}/km`;
    }
    default:
      return withUnit(formatNumber(shown(code, value), FRACTIONS[format] ?? 0), unitOf(code));
  }
}

/** Chênh lệch có dấu: `−9 ms`, `+12p`. */
export function formatMetricDelta(code: MetricCode, delta: number): string {
  const { format } = METRIC_CATALOG[code];
  if (format === "duration") return formatDurationDelta(minutesOf(code, delta));
  if (format === "clock") return formatDurationDelta(delta);
  return withUnit(formatNumber(shown(code, delta), FRACTIONS[format] ?? 0, true), unitOf(code));
}

export function figure(code: MetricCode, value: number, label: string = METRIC_CATALOG[code].nameVi): AdviceFigure {
  const { format } = METRIC_CATALOG[code];
  const unit = code === "strain.day" ? "strain" : (FIGURE_UNITS[format] ?? (unitOf(code) === "%" ? "pct" : null));
  return { label, value: format === "duration" ? minutesOf(code, value) : value, unit, display: formatMetric(code, value) };
}

export interface MetricLine {
  ten: string;
  gia_tri: string;
  nen_ca_nhan?: string;
  so_voi_nen?: string;
}

/**
 * Các chỉ số có số của một màn, đúng thứ tự màn. `withBaseline` tắt khi người dùng chưa cho đọc lịch sử: nền cá nhân
 * tính từ 28 ngày trước.
 */
export function metricLines(metrics: readonly MetricValue[], withBaseline: boolean, skip: ReadonlySet<string> = new Set()): MetricLine[] {
  return metrics.flatMap((metric): MetricLine[] => {
    const { code } = metric;
    if (metric.status !== "ok" || skip.has(code)) return [];
    // Màn Hôm nay hiện Sleep Score của Garmin dưới tên Giấc ngủ, nên điểm Kinetiq phải nói rõ nguồn.
    const ten = code === "sleep.score" ? "Điểm Giấc ngủ (Kinetiq)" : METRIC_CATALOG[code].nameVi;
    if (metric.text) return [{ ten, gia_tri: metric.text }];
    if (metric.value === null) {
      if (!metric.range) return [];
      return [{ ten, gia_tri: `${formatMetric(code, metric.range.low)} đến ${formatMetric(code, metric.range.high)}` }];
    }
    const line: MetricLine = { ten, gia_tri: formatMetric(code, metric.value) };
    if (withBaseline && metric.baseline) {
      line.nen_ca_nhan = formatMetric(code, metric.baseline.mean);
      line.so_voi_nen = `${formatMetricDelta(code, metric.value - metric.baseline.mean)} so với nền`;
    }
    return [line];
  });
}

/** `2026-12-15` → `15/12`. */
export const dayMonth = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** Bỏ dấu, chữ thường, gộp khoảng trắng: để so tên mục và tìm lời nhờ khi người dùng gõ không dấu. */
export const foldVietnamese = (text: string): string =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d").replace(/\s+/g, " ").trim();

/** Làm tròn tới đúng độ mịn đang hiện, để chênh lệch tính sẵn khớp với hai số người đọc thấy. */
export function roundShown(code: MetricCode, value: number): number {
  const { format, unit } = METRIC_CATALOG[code];
  const step = format === "distance" ? 100 : unit === "giây" ? 60 : 10 ** -(FRACTIONS[format] ?? 0);
  return Math.round(value / step) * step;
}
