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

/** `learning` khi nền đang học; còn lại `full` (chip tạm tính chỉ nằm ở vòng điểm, không lặp ở chín chỗ). */
function tileState(calibration: TodayResponse["calibration"]): ScoreState {
  if (calibration.stage !== "learning") return { kind: "full" };
  const { collected, required } = dayProgress(calibration);
  return { kind: "learning", daysCollected: collected, daysRequired: required };
}

/** Bốn ô đầu so với nền cá nhân nên theo trạng thái hiệu chỉnh; năm ô sau là số đo thẳng của Garmin (ba ô trong ngày, hai ô thể lực gần nhất). */
const BASELINE_TILES: ReadonlySet<string> = new Set(["hrv_night", "resting_hr", "sleep_duration", "steps"]);

/**
 * Ô trải cả hàng: khoảng nhịp tim (`48–156 bpm`) dài hơn số đơn, và đứng ở vị trí lẻ (thứ bảy) nên nếu không
 * trải thì lưới để trống một ô bên cạnh; hai ô thể lực sau nó vào cùng một hàng.
 */
const FULL_WIDTH_TILES: ReadonlySet<string> = new Set(["heart_rate"]);

/**
 * Lưới hai cột, chín ô theo `METRIC_TILE_KEYS`: bốn ô so nền, ba ô đo trong ngày, rồi VO2 max và Tuổi thể lực
 * ghép một hàng. Bề rộng mỗi ô khoảng 179px ở 402px, ô trải cả hàng khoảng 370px.
 */
export function MetricGrid({ metrics, calibration, className }: MetricGridProps) {
  const baselineState = tileState(calibration);
  const ordered = METRIC_TILE_KEYS.flatMap((key) => metrics.filter((tile) => tile.key === key).slice(0, 1));

  return (
    <section data-slot="metrics" aria-labelledby={TITLE_ID} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <SectionHeader title="Chỉ số chính" titleId={TITLE_ID} />
      <div className="grid grid-cols-2 gap-3">
        {ordered.map((tile) => {
          const display = describeMetricTile(tile);
          const spansRow = FULL_WIDTH_TILES.has(tile.key);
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
