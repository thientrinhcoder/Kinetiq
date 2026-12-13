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

/** Bốn ô đầu so với nền cá nhân nên theo trạng thái hiệu chỉnh; ba ô sau là số đo thẳng của Garmin trong ngày. */
const BASELINE_TILES: ReadonlySet<string> = new Set(["hrv_night", "resting_hr", "sleep_duration", "steps"]);

/**
 * Lưới hai cột, bảy ô theo `METRIC_TILE_KEYS`. Số ô lẻ nên ô cuối (Nhịp tim trong ngày) trải hai cột để
 * lưới không để một ô trống bên cạnh. Bề rộng mỗi ô khoảng 179px ở 402px, ô cuối khoảng 370px.
 */
export function MetricGrid({ metrics, calibration, className }: MetricGridProps) {
  const baselineState = tileState(calibration);
  const ordered = METRIC_TILE_KEYS.flatMap((key) => metrics.filter((tile) => tile.key === key).slice(0, 1));

  return (
    <section data-slot="metrics" aria-labelledby={TITLE_ID} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <SectionHeader title="Chỉ số chính" titleId={TITLE_ID} />
      <div className="grid grid-cols-2 gap-3">
        {ordered.map((tile, index) => {
          const display = describeMetricTile(tile);
          const spansRow = ordered.length % 2 === 1 && index === ordered.length - 1;
          return (
            <MetricTile
              key={tile.key}
              href="/chi-so"
              label={display.label}
              value={display.value}
              unit={display.unit}
              delta={display.delta ?? display.detail}
              state={BASELINE_TILES.has(tile.key) ? baselineState : { kind: "full" }}
              calibrationNote={false}
              className={spansRow ? "col-span-2" : undefined}
            />
          );
        })}
      </div>
    </section>
  );
}
