import type { MetricValue } from "@kinetiq/contracts";
import { formatDayMonth } from "@/components/charts/chart-geometry";
import { translateLabel } from "@/lib/metrics/labels";
import { findMetric } from "@/lib/metrics/metric-display";

/*
 * Giai đoạn chu kỳ chỉ để hiển thị (docs/design/metrics-body.md mục 3.1): khối chỉ có khi `cycle.phase` là
 * `ok`. Mọi trạng thái khác (không theo dõi chu kỳ, Garmin trả 204, dữ liệu trống, không hỗ trợ) không hiện
 * gì, để màn không gợi ý chu kỳ với người không theo dõi. Không đổi cảnh báo, dải nền hay mục tiêu theo chu kỳ.
 */

export interface CyclePhaseView {
  /** `Nang noãn`. */
  label: string;
  /** `Giai đoạn chu kỳ hôm nay` hoặc `Giai đoạn chu kỳ ngày 01/12`. */
  heading: string;
  /** `Giai đoạn chu kỳ hôm nay: nang noãn.` */
  spoken: string;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Khối giai đoạn chu kỳ của ngày đang xem; `null` khi không có dữ liệu chu kỳ `ok`. */
export function cyclePhaseView(metrics: ReadonlyArray<MetricValue>, date: string, today: string): CyclePhaseView | null {
  const metric = findMetric(metrics, "cycle.phase");
  if (metric?.status !== "ok" || !metric.text) return null;
  const label = translateLabel("cycle.phase", metric.text);
  const heading = date === today ? "Giai đoạn chu kỳ hôm nay" : `Giai đoạn chu kỳ ngày ${formatDayMonth(date)}`;
  return { label, heading, spoken: `${heading}: ${lowerFirst(label)}.` };
}
