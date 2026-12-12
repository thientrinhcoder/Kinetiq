import { METRIC_CATALOG, type MetricBaseline, type MetricCode, type MetricStatus, type MetricValue } from "@kinetiq/contracts";
import { EMPTY_VALUE, formatMetricDelta, formatMetricParts, formatMetricRange, joinMetricParts, type MetricParts } from "@/lib/format";
import { translateLabel } from "./labels";

/*
 * Đọc một `MetricValue` của phản hồi màn thành chữ hiển thị: mọi thiếu dữ liệu là `—` hoặc lời theo `status`,
 * không bao giờ là 0. Dùng chung cho thẻ tóm tắt, danh sách chi tiết và các khối riêng của màn Hồi phục,
 * Thể lực, Sinh hoạt (docs/design/metrics-sleep.md mục 1.3, 1.5).
 */

/** Hậu tố của dòng so với nền: `+4 ms so với nền`. */
export const BASELINE_SUFFIX = " so với nền";

/** Lời hiển thị khi mã không có số. */
export const NO_DATA_TEXT = "Không có dữ liệu";
export const UNSUPPORTED_TEXT = "Thiết bị không hỗ trợ";

/** Tìm một mã trong `metrics` của phản hồi màn; không có thì `undefined` (hợp đồng bảo đảm có đủ mã). */
export function findMetric(metrics: ReadonlyArray<MetricValue>, code: MetricCode): MetricValue | undefined {
  return metrics.find((metric) => metric.code === code);
}

/**
 * Trạng thái hiệu lực: mã `unsupported` của danh mục luôn `unsupported`; mã vắng trong phản hồi coi là
 * `no_data` (không bịa số).
 */
export function metricStatus(metric: MetricValue | undefined, code: MetricCode): MetricStatus {
  if (METRIC_CATALOG[code].support === "unsupported") return "unsupported";
  return metric?.status ?? "no_data";
}

/** Số của mã có `status: "ok"`; còn lại `null` (không bao giờ 0 thay cho thiếu). */
export function metricNumber(metric: MetricValue | undefined): number | null {
  if (metric?.status !== "ok") return null;
  return typeof metric.value === "number" && Number.isFinite(metric.value) ? metric.value : null;
}

export interface MetricDisplay {
  status: MetricStatus;
  /** Số và đơn vị tách riêng cho ô số; `—` khi không có số. */
  parts: MetricParts;
  /** Chuỗi đầy đủ `58 ms`, `Cân bằng`, `48–63 ms`; `—` khi không có số. */
  text: string;
}

/**
 * Giá trị đã định dạng theo danh mục: số qua `formatMetricParts`, khoảng qua `formatMetricRange`, nhãn
 * Garmin qua bảng dịch (`Chưa có bản dịch` khi lạ, không hiện chữ thô tiếng Anh).
 */
export function displayMetric(metric: MetricValue | undefined, code: MetricCode): MetricDisplay {
  const spec = METRIC_CATALOG[code];
  const status = metricStatus(metric, code);
  const empty: MetricDisplay = { status, parts: { text: EMPTY_VALUE, unit: null }, text: EMPTY_VALUE };
  if (status !== "ok" || !metric) return empty;

  if (spec.format === "label") {
    const text = translateLabel(code, metric.text);
    return { status, parts: { text, unit: null }, text };
  }
  if (spec.range && metric.range) {
    const text = formatMetricRange(spec, metric.range.low, metric.range.high);
    if (text === EMPTY_VALUE) return empty;
    return { status, parts: { text, unit: null }, text };
  }
  const parts = formatMetricParts(spec, metric.value);
  if (parts.text === EMPTY_VALUE) return { ...empty, status: "no_data" };
  return { status, parts, text: joinMetricParts(parts) };
}

/**
 * Chênh lệch so với tâm nền (`giá trị − baseline.mean`); `null` khi thiếu số hoặc chưa có nền (đang học).
 * `baseline` truyền riêng để dùng dải của `baselineBands` khi mã không mang nền.
 */
export function baselineDelta(metric: MetricValue | undefined, baseline?: MetricBaseline | null): number | null {
  const value = metricNumber(metric);
  const base = baseline ?? metric?.baseline ?? null;
  if (value === null || base === null) return null;
  return value - base.mean;
}

/** `+4 ms so với nền`; `null` khi không có chênh lệch. */
export function baselineDeltaText(code: MetricCode, delta: number | null): string | null {
  if (delta === null) return null;
  const text = formatMetricDelta(METRIC_CATALOG[code], delta);
  return text === EMPTY_VALUE ? null : `${text}${BASELINE_SUFFIX}`;
}
