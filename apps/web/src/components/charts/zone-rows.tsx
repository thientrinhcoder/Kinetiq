"use client";

import { useState } from "react";
import { focusRingInset } from "@/components/ui/interaction";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { zoneRowLabel, type ZoneKind } from "./chart-a11y";
import { ZONE_ROW_HEIGHT, zoneBarFraction } from "./chart-geometry";

/*
 * Năm hàng nút vùng (docs/design/charts.md §7): nhãn rộng 52, rãnh cao 8 `ring-track`, thanh `strain`
 * dài theo phút / phút lớn nhất, số rộng 44 canh phải. Chạm chọn hàng: nền `surface-raised`,
 * `aria-pressed`, dòng đọc số `Vùng 2 · 24p`; chạm lại bỏ chọn.
 */

export interface ZoneRowView {
  zone: number;
  minutes: number;
  /** Dòng phụ khi chọn: `129–146 nhịp/phút · Nền hiếu khí`. */
  detail: string;
}

export interface ZoneRowsProps {
  kind: ZoneKind;
  rows: ZoneRowView[];
  /** Dòng đọc số khi chưa chọn: `Tổng 1g17p trong năm vùng`. */
  defaultTitle: string;
  demoSelected?: number;
}

export function ZoneRows({ kind, rows, defaultTitle, demoSelected }: ZoneRowsProps) {
  const [selected, setSelected] = useState<number | null>(demoSelected ?? null);
  const max = Math.max(0, ...rows.map((r) => r.minutes));
  const current = rows.find((r) => r.zone === selected) ?? null;

  return (
    <>
      <div data-part="readout" className="flex h-12 min-w-0 flex-col justify-center gap-1">
        <p className="truncate font-numeric text-headline text-text tabular-nums">
          {current ? `Vùng ${current.zone} · ${formatDuration(current.minutes)}` : defaultTitle}
        </p>
        <p className="h-4 truncate text-caption text-text-muted">{current?.detail ?? ""}</p>
      </div>
      <div className="flex min-w-0 flex-col">
        {rows.map((row) => {
          const pressed = selected === row.zone;
          const fraction = zoneBarFraction(row.minutes, max);
          return (
            <button
              key={row.zone}
              type="button"
              aria-pressed={pressed}
              aria-label={zoneRowLabel(kind, row)}
              onClick={() => setSelected(pressed ? null : row.zone)}
              className={cn(
                "flex min-w-0 items-center gap-3 rounded-sm text-left select-none active:bg-surface-pressed",
                pressed && "bg-surface-raised",
                focusRingInset,
              )}
              style={{ height: ZONE_ROW_HEIGHT }}
            >
              <span className="w-13 shrink-0 text-footnote text-text-muted">{`Vùng ${row.zone}`}</span>
              <span aria-hidden="true" className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ring-track">
                {fraction > 0 ? (
                  <span className="absolute inset-y-0 left-0 rounded-full bg-strain" style={{ width: `${fraction * 100}%` }} />
                ) : null}
              </span>
              <span className="w-11 shrink-0 text-right font-numeric text-footnote text-text tabular-nums">
                {formatDuration(row.minutes)}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
