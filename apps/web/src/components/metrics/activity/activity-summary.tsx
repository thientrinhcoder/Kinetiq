import type { ActivityDetail } from "@kinetiq/contracts";
import { METRIC_CATALOG } from "@kinetiq/contracts";
import { MiniRing } from "@/components/charts/mini-ring";
import { MetricCell, MetricSummaryCard, RING_FLAT_CLASS } from "@/components/metrics/sleep/metric-summary";
import { numberOf, viewMetric } from "@/lib/metrics/metric-display";
import { summaryCodes } from "./activity-layout";

/**
 * Thẻ tóm tắt buổi tập (docs/design/metrics-strain.md mục 2.1): vòng Strain của buổi và sáu ô số theo loại.
 * Số của buổi tập là số đo Garmin hoặc Strain theo công thức, không cần nền cá nhân nên không có chip học nền
 * và không có `Cập nhật lúc`. Ô `Hiệu quả tập hiếu khí` có dòng phụ là nhãn Garmin đã dịch.
 */
export function ActivitySummary({ detail }: { detail: ActivityDetail }) {
  const { metrics } = detail;
  const strain = numberOf(metrics, "workout.strain");
  const teLabel = viewMetric(metrics, "workout.te_label");
  return (
    <MetricSummaryCard
      id="tom-tat-buoi-tap"
      srTitle="Tóm tắt buổi tập"
      ring={
        <MiniRing
          kind="strain"
          value={strain}
          state={strain === null ? { kind: "unscored", reasons: [] } : { kind: "full" }}
          className={RING_FLAT_CLASS}
        />
      }
    >
      {summaryCodes(detail.type).map((code) => (
        <MetricCell
          key={code}
          label={METRIC_CATALOG[code].nameVi}
          view={viewMetric(metrics, code)}
          sub={code === "workout.te_aerobic" && teLabel.status === "ok" ? teLabel.text : undefined}
        />
      ))}
    </MetricSummaryCard>
  );
}
