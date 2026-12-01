import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Vòng ba cung trang trí quanh biểu tượng trạng thái, lấy từ biểu tượng app (docs/design/pwa-assets.md):
 * cung phải 130°, cung dưới trái 80°, cung trên trái 60°, khe 30°. Không mang số liệu, luôn
 * `aria-hidden`; nghĩa của trạng thái nằm ở tiêu đề và mô tả.
 */
const SIZE = 72;
const RADIUS = 31;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const ARCS = [
  { start: -65, sweep: 130, brand: "text-recovery-good" },
  { start: 95, sweep: 80, brand: "text-strain" },
  { start: 205, sweep: 60, brand: "text-sleep" },
] as const;

export type HaloTone = "brand" | "muted" | "danger";

const toneClasses: Record<HaloTone, string> = {
  brand: "",
  muted: "text-border-strong",
  danger: "text-danger",
};

const iconClasses: Record<HaloTone, string> = {
  brand: "text-text",
  muted: "text-text-muted",
  danger: "text-danger",
};

export function StateHalo({
  icon,
  tone,
  spinning = false,
  className,
}: {
  icon: ReactNode;
  tone: HaloTone;
  /** Xoay vòng khi đang tải; tắt theo `prefers-reduced-motion` qua `animate-sync-spin`. */
  spinning?: boolean;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={cn("relative inline-flex size-18 shrink-0 items-center justify-center", className)}>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className={cn("absolute inset-0 size-full", spinning && "animate-sync-spin [animation-duration:calc(var(--duration-spin)*2.5)]")}
        fill="none"
      >
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeWidth={5} className="stroke-ring-track" />
        {ARCS.map(({ start, sweep, brand }) => {
          // Trừ 6° mỗi cung để đầu bo tròn không lấn vào khe
          const length = (CIRCUMFERENCE * (sweep - 6)) / 360;
          return (
            <circle
              key={start}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              strokeWidth={5}
              strokeLinecap="round"
              stroke="currentColor"
              strokeDasharray={`${length} ${CIRCUMFERENCE}`}
              transform={`rotate(${start + 3} ${SIZE / 2} ${SIZE / 2})`}
              className={tone === "brand" ? brand : toneClasses[tone]}
            />
          );
        })}
      </svg>
      <span className={cn("relative [&_svg]:size-7", iconClasses[tone])}>{icon}</span>
    </span>
  );
}
