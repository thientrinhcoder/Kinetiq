import type { MetricFormat } from "@kinetiq/contracts";
import { EMPTY_VALUE, isFiniteNumber, RANGE_DASH } from "./constants";
import { formatClock } from "./date-time";
import { formatPace } from "./distance";
import { formatDuration, formatDurationDelta } from "./duration";
import { formatDelta, formatNumber, formatRange } from "./number";

/*
 * Định dạng một giá trị theo mục `METRIC_CATALOG` (`format`, `unit`). Đây là lối duy nhất giao diện và
 * `docs/design/metric-dictionary.mjs` đổi số của API thành chữ, nên từ điển và màn hình không lệch nhau.
 * Bảng quy ước: docs/design/metric-dictionary.md §2.
 */

/** Phần của mục danh mục cần để định dạng (`MetricDefinition` thoả kiểu này). */
export interface MetricDisplaySpec {
  format: MetricFormat;
  /** Đơn vị của `value` trong API (`phút`, `giây`, `nhịp/phút`, `m`…); `null` khi không có. */
  unit: string | null;
}

/** Số và đơn vị tách riêng, để ô chỉ số và dòng đọc số in đơn vị nhỏ, màu phụ. */
export interface MetricParts {
  text: string;
  /** Đơn vị hiển thị; `null` khi chữ đã đủ nghĩa (`7g12p`, `22:45`) hoặc giá trị thiếu. */
  unit: string | null;
}

const FIXED_UNITS: Partial<Record<MetricFormat, string>> = {
  steps: "bước",
  bpm: "nhịp/phút",
  brpm: "nhịp thở/phút",
  ms: "ms",
  kcal: "kcal",
  percent: "%",
  distance: "km",
};

const FRACTION_DIGITS: Partial<Record<MetricFormat, number>> = { decimal1: 1, decimal2: 2, brpm: 1, distance: 1 };

/** Định dạng tự mang đơn vị trong chữ, không in đơn vị riêng. */
const SELF_DESCRIBING: ReadonlySet<MetricFormat> = new Set(["duration", "clock", "pace", "label", "series", "list"]);

/** Số chữ số thập phân khi hiển thị theo `format`. */
export function metricFractionDigits(spec: MetricDisplaySpec): number {
  return FRACTION_DIGITS[spec.format] ?? 0;
}

/** Đơn vị in sau số (`ms`, `nhịp/phút`, `%`, `km`, `kg`); `null` với thời lượng, mốc giờ, tốc độ, nhãn. */
export function metricDisplayUnit(spec: MetricDisplaySpec): string | null {
  if (SELF_DESCRIBING.has(spec.format)) return null;
  return FIXED_UNITS[spec.format] ?? spec.unit;
}

/**
 * Thời lượng đổi về phút theo đơn vị của danh mục: mã thời lượng Căng thẳng (`stress.duration.*`,
 * `stress.self_duration.*`) tính giây, các mã khác tính phút.
 */
export function metricMinutes(spec: Pick<MetricDisplaySpec, "unit">, value: number): number {
  return spec.unit === "giây" ? value / 60 : value;
}

/** Giá trị theo đơn vị hiển thị: mét đổi ra ki lô mét; còn lại giữ nguyên. */
function displayNumber(spec: MetricDisplaySpec, value: number): number {
  return spec.format === "distance" ? value / 1000 : value;
}

/** Ghép số và đơn vị: `58 ms`, `72%` (phần trăm viết liền). */
export function joinMetricParts({ text, unit }: MetricParts): string {
  if (!unit) return text;
  return unit === "%" ? `${text}%` : `${text} ${unit}`;
}

/** Số và đơn vị của một giá trị: `{ text: "58", unit: "ms" }`, `{ text: "7g12p", unit: null }`. */
export function formatMetricParts(spec: MetricDisplaySpec, value: number | null | undefined): MetricParts {
  if (!isFiniteNumber(value)) return { text: EMPTY_VALUE, unit: null };
  switch (spec.format) {
    case "duration": {
      const text = formatDuration(metricMinutes(spec, value));
      return { text, unit: null };
    }
    case "clock":
      return { text: formatClock(value), unit: null };
    case "pace":
      return { text: formatPace(value), unit: null };
    case "label":
    case "series":
    case "list":
      // Không phải số: nhãn đọc ở `MetricValue.text`, chuỗi và danh sách có thành phần riêng.
      return { text: EMPTY_VALUE, unit: null };
    default: {
      if (spec.format === "distance" && value < 0) return { text: EMPTY_VALUE, unit: null };
      const text = formatNumber(displayNumber(spec, value), { fractionDigits: metricFractionDigits(spec) });
      return { text, unit: metricDisplayUnit(spec) };
    }
  }
}

/** Giá trị đầy đủ: `58 ms`, `7g12p`, `22:45`, `5,2 km`, `5:32/km`, `8.432 bước`, `72%`; thiếu → `—`. */
export function formatMetricValue(spec: MetricDisplaySpec, value: number | null | undefined): string {
  const parts = formatMetricParts(spec, value);
  return parts.text === EMPTY_VALUE ? EMPTY_VALUE : joinMetricParts(parts);
}

/** Khoảng giá trị: `48–60 ms`, `22:00–23:00`, `7g00p–8g00p`, `11,1–14,1`; một đầu thiếu → `—`. */
export function formatMetricRange(
  spec: MetricDisplaySpec,
  low: number | null | undefined,
  high: number | null | undefined,
): string {
  if (!isFiniteNumber(low) || !isFiniteNumber(high)) return EMPTY_VALUE;
  if (spec.format === "clock" || spec.format === "duration" || spec.format === "pace") {
    return `${formatMetricValue(spec, low)}${RANGE_DASH}${formatMetricValue(spec, high)}`;
  }
  const unit = metricDisplayUnit(spec) ?? undefined;
  return formatRange(displayNumber(spec, low), displayNumber(spec, high), unit, {
    fractionDigits: metricFractionDigits(spec),
  });
}

/**
 * Chênh lệch có dấu so với nền: `+4 ms`, `−3 nhịp/phút`, `+0,2 nhịp thở/phút`; thời lượng và mốc giờ
 * theo phút `+12p`, `−1g05p`. Không hợp lệ → `—`.
 */
export function formatMetricDelta(spec: MetricDisplaySpec, delta: number | null | undefined): string {
  if (!isFiniteNumber(delta)) return EMPTY_VALUE;
  if (spec.format === "duration") return formatDurationDelta(metricMinutes(spec, delta));
  if (spec.format === "clock") return formatDurationDelta(delta);
  const unit = metricDisplayUnit(spec) ?? undefined;
  return formatDelta(displayNumber(spec, delta), unit, { fractionDigits: metricFractionDigits(spec) });
}
