"use client";

import { useState } from "react";
import { focusRingInset } from "@/components/ui/interaction";
import { EMPTY_VALUE, formatDuration, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { stageButtonLabel, type SleepStageSummary } from "./chart-a11y";
import { STAGE_BAR_MAX, STAGE_COLUMNS_HEIGHT, stageBarHeight } from "./chart-geometry";

/*
 * Bốn nút cột giai đoạn ngủ (docs/design/charts.md §6). Chạm chọn cột: viền 2px cách thanh 2px,
 * `aria-pressed`, dòng đọc số `Sâu · 1g05p`; chạm lại bỏ chọn. Mỗi nút là vùng chạm 75,5 × 176.
 */

export type StageKey = SleepStageSummary["key"];

export interface StageColumnsProps {
  stages: SleepStageSummary[];
  /** Dòng đọc số khi chưa chọn: `Ngủ 6g12p · Thức 28p`. */
  defaultTitle: string;
  /** Dòng phụ: `23:30 → 06:10 · Trên giường 6g40p`. */
  windowLine: string;
  demoSelected?: StageKey;
}

export function StageColumns({ stages, defaultTitle, windowLine, demoSelected }: StageColumnsProps) {
  const [selected, setSelected] = useState<StageKey | null>(demoSelected ?? null);
  const max = Math.max(0, ...stages.map((s) => s.minutes ?? 0));
  const current = stages.find((s) => s.key === selected) ?? null;
  const title = current
    ? `${current.label} · ${current.minutes === null ? "Không có dữ liệu" : formatDuration(current.minutes)}`
    : defaultTitle || EMPTY_VALUE;

  return (
    <>
      <div data-part="readout" className="flex h-12 min-w-0 flex-col justify-center gap-1">
        <p className="truncate font-numeric text-headline text-text tabular-nums">{title}</p>
        <p className="h-4 truncate text-caption text-text-muted">{windowLine}</p>
      </div>
      <div className="grid min-w-0 grid-cols-4 gap-3" style={{ height: STAGE_COLUMNS_HEIGHT }}>
        {stages.map((stage) => {
          const height = stageBarHeight(stage.minutes, max, STAGE_BAR_MAX);
          const pressed = selected === stage.key;
          return (
            <button
              key={stage.key}
              type="button"
              aria-pressed={pressed}
              aria-label={stageButtonLabel(stage)}
              onClick={() => setSelected(pressed ? null : stage.key)}
              className={cn(
                "flex min-w-0 flex-col items-center justify-end rounded-sm pb-0 select-none active:bg-surface-pressed",
                focusRingInset,
              )}
            >
              <span className="mb-1 font-numeric text-footnote text-text tabular-nums">
                {stage.minutes === null ? EMPTY_VALUE : formatDuration(stage.minutes)}
              </span>
              {height > 0 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-8 rounded-t-[6px]",
                    stage.key === "awake" ? "bg-text-subtle" : "bg-sleep",
                    pressed && "outline-2 outline-offset-2 outline-text outline-solid",
                  )}
                  style={{ height }}
                />
              ) : (
                <span aria-hidden="true" className={cn("h-0 w-8", pressed && "outline-2 outline-offset-2 outline-text outline-solid")} />
              )}
              <span className="mt-2 h-5 text-footnote text-text-muted">{stage.label}</span>
              <span className="h-4 font-numeric text-caption text-text-subtle tabular-nums">
                {stage.pct === null ? "" : formatPercent(stage.pct, { fractionDigits: 0 })}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
