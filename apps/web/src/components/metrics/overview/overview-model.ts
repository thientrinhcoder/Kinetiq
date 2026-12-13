import type { MetricCode, TrendResponse } from "@kinetiq/contracts";
import { formatDayMonth } from "@/components/charts/chart-geometry";
import { viewMetric, type MetricView } from "@/lib/metrics/metric-display";

/*
 * Hàm thuần của trang mục lục Chỉ số: đổi một số đơn hay điểm gần nhất của xu hướng thành `MetricView` để
 * thẻ tóm tắt dùng chung `MetricCell`. Thiếu số thì `no_data`, không bao giờ thành 0.
 */

/** `MetricView` của một số rời (ví dụ `EnergyDay.current`), định dạng theo danh mục của `code`. */
export function viewNumber(code: MetricCode, value: number | null | undefined): MetricView {
  if (value === null || value === undefined || !Number.isFinite(value)) return { status: "no_data", code };
  return viewMetric([{ code, status: "ok", value }], code);
}

export interface LatestReading {
  view: MetricView;
  /** Ngày của lần đo gần nhất; `null` khi cả khoảng không có số. */
  date: string | null;
}

/** Lần đo gần nhất trong xu hướng (chỉ số thưa như cân nặng, VO2 max); xu hướng lỗi là `null` → `no_data`. */
export function latestReading(code: MetricCode, trend: TrendResponse | null): LatestReading {
  if (trend?.status === "unsupported") return { view: { status: "unsupported", code }, date: null };
  const point = trend ? [...trend.points].reverse().find((p) => p.value !== null && Number.isFinite(p.value)) : undefined;
  if (!point) return { view: { status: "no_data", code }, date: null };
  return { view: viewNumber(code, point.value), date: point.date };
}

/** Dòng phụ `Đo ngày 05/12` khi lần đo gần nhất không phải ngày đang xem; cùng ngày thì không có dòng. */
export function readingDateNote(reading: LatestReading, date: string): string | undefined {
  if (!reading.date || reading.date === date) return undefined;
  return `Đo ngày ${formatDayMonth(reading.date)}`;
}
