import type { SleepScreenResponse } from "@kinetiq/contracts";
import { MiniRing } from "@/components/charts/mini-ring";
import { addDaysToKey, formatDayMonth } from "@/components/charts/chart-geometry";
import { numberOf, viewMetric } from "@/lib/metrics/metric-display";
import { summaryRingState } from "@/lib/metrics/summary-ring-state";
import { MetricCell, MetricSummaryCard, RING_FLAT_CLASS } from "./metric-summary";

/** Thẻ tóm tắt Giấc ngủ: vòng điểm, `Tổng thời gian ngủ`, `Nhu cầu ngủ`, `Nợ ngủ`, `Hiệu quả giấc ngủ`. */
export function SleepSummary({ screen }: { screen: SleepScreenResponse }) {
  const { metrics, calibration, date, updatedAt } = screen;
  const score = numberOf(metrics, "sleep.score");
  const night = `${formatDayMonth(addDaysToKey(date, -1))} tới ${formatDayMonth(date)}`;
  return (
    <MetricSummaryCard
      id="tom-tat-giac-ngu"
      srTitle={`Tóm tắt đêm ${night}`}
      ring={<MiniRing kind="sleep" value={score} state={summaryRingState(calibration, score)} className={RING_FLAT_CLASS} />}
      calibration={calibration}
      score={score}
      updatedAt={updatedAt}
    >
      <MetricCell label="Tổng thời gian ngủ" view={viewMetric(metrics, "sleep.asleep")} withBaseline />
      <MetricCell label="Nhu cầu ngủ" view={viewMetric(metrics, "sleep.need")} />
      <MetricCell label="Nợ ngủ" view={viewMetric(metrics, "sleep.debt")} />
      <MetricCell label="Hiệu quả giấc ngủ" view={viewMetric(metrics, "sleep.efficiency")} />
    </MetricSummaryCard>
  );
}
