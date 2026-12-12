import type { StrainScreenResponse } from "@kinetiq/contracts";
import { formatDayMonth } from "@/components/charts/chart-geometry";
import { MiniRing } from "@/components/charts/mini-ring";
import { MetricCell, MetricSummaryCard, RING_FLAT_CLASS } from "@/components/metrics/sleep/metric-summary";
import { baselineNote, numberOf, viewMetric } from "@/lib/metrics/metric-display";
import { summaryRingState } from "@/lib/metrics/summary-ring-state";

/**
 * Thẻ tóm tắt Strain (docs/design/metrics-strain.md mục 1.1): vòng Strain kèm dòng so với nền, `Strain mục
 * tiêu` và ba ô phút vận động. Nền chỉ có khi nền cá nhân đã đủ; đang học thì không có dòng so với nền.
 */
export function StrainSummary({ screen }: { screen: StrainScreenResponse }) {
  const { metrics, calibration, date, updatedAt } = screen;
  const score = numberOf(metrics, "strain.day");
  const note = baselineNote(viewMetric(metrics, "strain.day"));
  return (
    <MetricSummaryCard
      id="tom-tat-strain"
      srTitle={`Tóm tắt Strain ngày ${formatDayMonth(date)}`}
      ring={<MiniRing kind="strain" value={score} state={summaryRingState(calibration, score)} className={RING_FLAT_CLASS} />}
      ringNote={
        note ? (
          <>
            <p aria-hidden="true" className="text-caption text-text-muted">
              {note.text}
            </p>
            <p className="sr-only">{note.spoken}</p>
          </>
        ) : null
      }
      calibration={calibration}
      score={score}
      updatedAt={updatedAt}
    >
      <MetricCell label="Strain mục tiêu" view={viewMetric(metrics, "strain.target")} tone="strain" />
      <MetricCell label="Phút vận động mạnh" view={viewMetric(metrics, "activity_day.intensity_min.vigorous")} />
      <MetricCell label="Phút vận động vừa" view={viewMetric(metrics, "activity_day.intensity_min.moderate")} />
      <MetricCell label="Mục tiêu phút vận động trong tuần" view={viewMetric(metrics, "activity_day.intensity_min.goal")} />
    </MetricSummaryCard>
  );
}
