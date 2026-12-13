import type { GarminSleepScore } from "@kinetiq/contracts";
import { createElement } from "react";
import { cn } from "@/lib/utils";
import { formatGarminSleep, garminSleepAriaLabel, garminSleepBand, garminSleepCaption, roundGarminSleep } from "./garmin-sleep-bands";
import { RingFace } from "./score-ring";
import { SCORE_COLOR_CLASSES } from "./score-bands";

/*
 * Vòng Giấc ngủ của màn Hôm nay (Sleep Score của Garmin), chỉ trình bày. Cùng hình học và chuyển động
 * với `ScoreRing` (qua `RingFace`), thang 0–100, cung giữ màu tím Giấc ngủ. Điểm Giấc ngủ của Kinetiq
 * có màn giải thích riêng nên vòng này không phải liên kết. Mô tả: docs/design/today-screen.md.
 */

const SIZE = {
  md: { box: "size-26", value: "text-title-2" },
  sm: { box: "size-20", value: "text-title-3" },
} as const;

export interface GarminSleepRingProps {
  sleep: GarminSleepScore;
  size?: keyof typeof SIZE;
  /** Vị trí trong hàng vòng để lệch nhịp `--stagger-ring`. */
  order?: number;
  className?: string;
}

export function GarminSleepRing({ sleep, size = "sm", order = 0, className }: GarminSleepRingProps) {
  const rounded = roundGarminSleep(sleep.value);
  const band = garminSleepBand(rounded);
  const caption = garminSleepCaption(sleep);
  const sizes = SIZE[size];
  const color = SCORE_COLOR_CLASSES.sleep;
  // createElement: biểu tượng tra theo dải lúc chạy, không khai báo thành phần mới trong lúc dựng.
  const icon = band
    ? createElement(band.icon, { "aria-hidden": true, strokeWidth: 2.25, className: "mt-0.5 size-3.5 shrink-0" })
    : null;
  return (
    <div
      role="img"
      aria-label={garminSleepAriaLabel(sleep)}
      data-score="sleep"
      data-state={band ? band.band : "unscored"}
      className={cn("flex min-w-0 flex-col items-center gap-2 text-center", className)}
    >
      <RingFace boxClass={sizes.box} fraction={rounded === null ? 0 : rounded / 100} strokeClass={band ? color.stroke : ""} order={order}>
        <span className={cn("font-numeric tabular-nums", sizes.value, band ? "text-text" : "text-text-subtle")}>
          {formatGarminSleep(rounded)}
        </span>
      </RingFace>
      <span className="text-footnote font-semibold text-text-muted">Giấc ngủ</span>
      {band ? (
        <span className={cn("inline-flex min-w-0 items-start gap-1 text-caption font-semibold", color.text)}>
          {icon}
          <span className="min-w-0">{band.label}</span>
        </span>
      ) : null}
      {caption ? <span className="text-caption text-text-muted">{caption}</span> : null}
    </div>
  );
}
