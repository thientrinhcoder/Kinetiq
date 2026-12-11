import { METRIC_TILE_KEYS, type TodayResponse } from "@kinetiq/contracts";
import { MetricTile } from "@/components/score/metric-tile";
import { dayProgress, type ScoreState } from "@/components/score/score-state";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/lib/utils";
import { describeMetricTile } from "./today-format";

const TITLE_ID = "chi-so-chinh-tieu-de";

export interface MetricGridProps {
  metrics: TodayResponse["metrics"];
  calibration: TodayResponse["calibration"];
  className?: string;
}

/** `learning` khi nền đang học; còn lại `full` (chip tạm tính chỉ nằm ở vòng điểm, không lặp ở bảy chỗ). */
function tileState(calibration: TodayResponse["calibration"]): ScoreState {
  if (calibration.stage !== "learning") return { kind: "full" };
  const { collected, required } = dayProgress(calibration);
  return { kind: "learning", daysCollected: collected, daysRequired: required };
}

export function MetricGrid({ metrics, calibration, className }: MetricGridProps) {
  const state = tileState(calibration);
  const ordered = METRIC_TILE_KEYS.flatMap((key) => metrics.filter((tile) => tile.key === key).slice(0, 1));

  return (
    <section data-slot="metrics" aria-labelledby={TITLE_ID} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <SectionHeader title="Chỉ số chính" titleId={TITLE_ID} />
      <div className="grid grid-cols-2 gap-3">
        {ordered.map((tile) => {
          const display = describeMetricTile(tile);
          return (
            <MetricTile
              key={tile.key}
              href="/chi-so"
              label={display.label}
              value={display.value}
              unit={display.unit}
              delta={display.delta}
              state={state}
              calibrationNote={false}
            />
          );
        })}
      </div>
    </section>
  );
}
