import { METRIC_CATALOG, type MetricBaseline, type MetricCode, type MetricValue } from "@kinetiq/contracts";
import { spokenDelta, spokenMetricValue } from "@/components/charts/chart-a11y";
import {
  EMPTY_VALUE,
  formatMetricDelta,
  formatMetricParts,
  formatMetricRange,
  joinMetricParts,
  type MetricDisplaySpec,
} from "@/lib/format";
import { STATUS_LABELS_VI, translateLabel } from "./labels";

/*
 * Đổi một `MetricValue` của màn Chỉ số thành chữ để hiện: số theo định dạng của danh mục, nhãn chữ đã dịch,
 * khoảng, dòng so với nền và câu đọc cho trình đọc màn hình. Mã thiếu trong phản hồi, `no_data`, giá trị không
 * hữu hạn đều thành `no_data`; mã `unsupported` giữ nguyên. Không bao giờ đổi giá trị thiếu thành 0.
 */

export const NO_DATA_TEXT = STATUS_LABELS_VI.no_data;
export const UNSUPPORTED_TEXT = STATUS_LABELS_VI.unsupported;

export type MetricView =
  | {
      status: "ok";
      code: MetricCode;
      /** Phần số hoặc chữ chính: `6g12p`, `14,2`, `Cân bằng`, `22:00–23:00`. */
      text: string;
      /** Đơn vị in nhỏ sau số (`nhịp thở/phút`); `null` khi chữ đã đủ nghĩa. */
      unit: string | null;
      /** Số kèm đơn vị: `14,2 nhịp thở/phút`. */
      full: string;
      /** Câu đọc: `14,2 nhịp thở mỗi phút`. */
      spoken: string;
      value: number | null;
      metric: MetricValue;
    }
  | { status: "no_data"; code: MetricCode }
  | { status: "unsupported"; code: MetricCode };

export function findMetric(metrics: ReadonlyArray<MetricValue>, code: MetricCode): MetricValue | undefined {
  return metrics.find((metric) => metric.code === code);
}

function specOf(code: MetricCode): MetricDisplaySpec {
  return METRIC_CATALOG[code];
}

function isFinitePair(range: MetricValue["range"]): range is { low: number; high: number } {
  return range != null && Number.isFinite(range.low) && Number.isFinite(range.high);
}

/** Giá trị của một mã trong `metrics`; mã không có trong danh sách là `no_data`. */
export function viewMetric(metrics: ReadonlyArray<MetricValue>, code: MetricCode): MetricView {
  const def = METRIC_CATALOG[code];
  const metric = findMetric(metrics, code);
  if (def.support === "unsupported" || metric?.status === "unsupported") return { status: "unsupported", code };
  if (!metric || metric.status !== "ok") return { status: "no_data", code };

  if (def.format === "label") {
    if (metric.text == null || metric.text.trim() === "") return { status: "no_data", code };
    const text = translateLabel(code, metric.text);
    return { status: "ok", code, text, unit: null, full: text, spoken: text, value: null, metric };
  }

  if (def.range) {
    if (!isFinitePair(metric.range)) return { status: "no_data", code };
    const text = formatMetricRange(specOf(code), metric.range.low, metric.range.high);
    const spoken = `từ ${spokenMetricValue(specOf(code), metric.range.low)} đến ${spokenMetricValue(specOf(code), metric.range.high)}`;
    return { status: "ok", code, text, unit: null, full: text, spoken, value: null, metric };
  }

  if (metric.value === null || !Number.isFinite(metric.value)) return { status: "no_data", code };
  const parts = formatMetricParts(specOf(code), metric.value);
  if (parts.text === EMPTY_VALUE) return { status: "no_data", code };
  return {
    status: "ok",
    code,
    text: parts.text,
    unit: parts.unit,
    full: joinMetricParts(parts),
    spoken: spokenMetricValue(specOf(code), metric.value),
    value: metric.value,
    metric,
  };
}

/** Số của mã khi `ok`, ngược lại `null`; dùng cho phép tính (điểm, vòng) để thiếu không thành 0. */
export function numberOf(metrics: ReadonlyArray<MetricValue>, code: MetricCode): number | null {
  const view = viewMetric(metrics, code);
  return view.status === "ok" ? view.value : null;
}

export interface BaselineNote {
  /** Chênh lệch so với tâm nền (`giá trị − baseline.mean`). */
  delta: number;
  /** `−42p so với nền`, `+0,2 nhịp thở/phút so với nền`. */
  text: string;
  /** `giảm 42 phút so với nền`. */
  spoken: string;
}

/**
 * Dòng so với nền cá nhân; `null` khi không có giá trị hoặc không có nền (đang học). `fallback` là dải nền
 * của ngày (`baselineBands`) dùng khi mã không mang nền riêng.
 */
export function baselineNote(view: MetricView, fallback?: MetricBaseline | null): BaselineNote | null {
  if (view.status !== "ok" || view.value === null) return null;
  const baseline = view.metric.baseline ?? fallback ?? null;
  if (!baseline || !Number.isFinite(baseline.mean)) return null;
  const delta = view.value - baseline.mean;
  const text = formatMetricDelta(specOf(view.code), delta);
  if (text === EMPTY_VALUE) return null;
  return { delta, text: `${text} so với nền`, spoken: `${spokenDelta(specOf(view.code), delta)} so với nền` };
}

/** Chữ thay số khi không `ok`: `Không có dữ liệu` hoặc `Thiết bị không hỗ trợ`. */
export function missingText(view: Exclude<MetricView, { status: "ok" }>): string {
  return view.status === "unsupported" ? UNSUPPORTED_TEXT : NO_DATA_TEXT;
}
