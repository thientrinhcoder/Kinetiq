import type { Energy } from "@kinetiq/contracts";
import { createElement } from "react";
import { cn } from "@/lib/utils";
import { ENERGY_BAND_ICONS, energyAriaLabel, energyBand, energyCaption, formatEnergy, roundEnergy } from "./energy-bands";
import { SCORE_COLOR_CLASSES } from "./score-bands";
import { RingFace } from "./score-ring";

/*
 * Vòng Năng lượng (Body Battery của Garmin), chỉ trình bày. Cùng hình học và chuyển động với `ScoreRing`
 * (qua `RingFace`), thang 0–100, không có trạng thái hiệu chỉnh. Mô tả: docs/design/energy-ring.md.
 */

const SIZE = {
  md: { box: "size-26", value: "text-title-2" },
  sm: { box: "size-20", value: "text-title-3" },
} as const;

export interface EnergyRingProps {
  energy: Energy;
  /** Ngày của vòng (`YYYY-MM-DD`), để chữ phụ biết `asOf` có cùng ngày hay không. */
  date: string;
  size?: keyof typeof SIZE;
  /** Vị trí trong hàng vòng để lệch nhịp `--stagger-ring`. */
  order?: number;
  className?: string;
}

export function EnergyRing({ energy, date, size = "sm", order = 0, className }: EnergyRingProps) {
  const rounded = roundEnergy(energy.value);
  const band = energyBand(rounded);
  const caption = energyCaption(energy, date);
  const sizes = SIZE[size];
  // createElement: biểu tượng tra theo dải lúc chạy, không khai báo thành phần mới trong lúc dựng.
  const icon = band
    ? createElement(ENERGY_BAND_ICONS[band.band], {
        "aria-hidden": true,
        strokeWidth: 2.25,
        className: "mt-0.5 size-3.5 shrink-0",
      })
    : null;
  return (
    <div
      role="img"
      aria-label={energyAriaLabel(energy, date)}
      data-score="energy"
      data-state={band ? band.band : "unscored"}
      className={cn("flex min-w-0 flex-col items-center gap-2 text-center", className)}
    >
      <RingFace
        boxClass={sizes.box}
        fraction={rounded === null ? 0 : rounded / 100}
        strokeClass={band ? SCORE_COLOR_CLASSES[band.colorToken].stroke : ""}
        order={order}
      >
        <span className={cn("font-numeric tabular-nums", sizes.value, band ? "text-text" : "text-text-subtle")}>
          {formatEnergy(rounded)}
        </span>
      </RingFace>
      <span className="text-footnote font-semibold text-text-muted">Năng lượng</span>
      {band ? (
        <span
          className={cn(
            "inline-flex min-w-0 items-start gap-1 text-caption font-semibold",
            SCORE_COLOR_CLASSES[band.colorToken].text,
          )}
        >
          {icon}
          <span className="min-w-0">{band.label}</span>
        </span>
      ) : null}
      {caption ? <span className="text-caption text-text-muted">{caption}</span> : null}
    </div>
  );
}
