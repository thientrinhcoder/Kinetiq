import { createElement, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CalibrationNotes } from "./calibration-notes";
import { SCORE_COLOR_CLASSES, scoreBand, scoreBandIcon, type ScoreBandInfo } from "./score-bands";
import {
  dayProgress,
  describeScore,
  formatScoreValue,
  ringFraction,
  SCORE_LABELS,
  type ScoreKind,
  type ScoreState,
} from "./score-state";

/*
 * Vòng điểm SVG, chỉ trình bày: nhận `value` và `state`, không gọi API.
 * Màu cung và nhãn dải lấy từ `scoreBand()` (docs/design/score-bands.md), xếp dải theo số đã làm tròn.
 * Chuyển động theo docs/design/motion.md: cung đặt sẵn giá trị cuối, `animate-ring-fill` chỉ khai báo
 * điểm đầu nên khi giảm chuyển động vòng hiện ngay giá trị cuối. Mô tả: docs/design/score-states.md.
 */

const VIEWBOX = 120;
const RADIUS = 52;
const STROKE = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Nhãn dải có biểu tượng, được xuống dòng (cột hẹp không cắt "Cần nghỉ ngơi"). */
function BandLabel({ kind, info }: { kind: ScoreKind; info: ScoreBandInfo }) {
  // createElement: biểu tượng tra theo dải lúc chạy, không khai báo thành phần mới trong lúc dựng.
  const icon = createElement(scoreBandIcon(kind, info.band), {
    "aria-hidden": true,
    strokeWidth: 2.25,
    className: "mt-0.5 size-3.5 shrink-0",
  });
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-start gap-1 text-caption font-semibold",
        SCORE_COLOR_CLASSES[info.colorToken].text,
      )}
    >
      {icon}
      <span className="min-w-0">{info.label}</span>
    </span>
  );
}

/** Nhãn dải đưa vào câu đọc: "hồi phục tốt", "mức Tối ưu", "mức Vừa". */
function spokenBand(kind: ScoreKind, info: ScoreBandInfo): string {
  return kind === "recovery" ? info.label : `mức ${info.label}`;
}

export interface RingFaceProps {
  /** Lớp kích thước hộp vòng, ví dụ `size-20`. */
  boxClass: string;
  /** Phần cung tô, 0–1. */
  fraction: number;
  /** Lớp `stroke-*` của cung; bỏ trống khi không vẽ cung. */
  strokeClass: string;
  /** Vị trí trong hàng vòng để lệch nhịp `--stagger-ring`. */
  order?: number;
  /** Nội dung giữa vòng (số, đơn vị). */
  children: ReactNode;
}

/** Đường nền, cung tô và chỗ đặt số giữa vòng; dùng chung cho vòng điểm và vòng Năng lượng. */
export function RingFace({ boxClass, fraction, strokeClass, order = 0, children }: RingFaceProps) {
  const arcStyle = {
    "--ring-circumference": `${CIRCUMFERENCE}`,
    "--ring-offset": `${CIRCUMFERENCE * (1 - fraction)}`,
    strokeDasharray: `${CIRCUMFERENCE}`,
    strokeDashoffset: "var(--ring-offset)",
    animationDelay: `calc(var(--stagger-ring) * ${Math.max(0, Math.floor(order))})`,
  } as CSSProperties;
  return (
    <div className={cn("relative shrink-0", boxClass)}>
      <svg viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} aria-hidden="true" className="size-full -rotate-90">
        <circle cx={VIEWBOX / 2} cy={VIEWBOX / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-ring-track" />
        {fraction > 0 ? (
          <circle
            cx={VIEWBOX / 2}
            cy={VIEWBOX / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            className={cn("animate-ring-fill", strokeClass)}
            style={arcStyle}
          />
        ) : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

const SIZE = {
  lg: { box: "size-40", value: "text-metric-xl", learning: "text-title-1", unit: "text-footnote" },
  md: { box: "size-26", value: "text-title-2", learning: "text-title-3", unit: "text-caption" },
  /** 80px: hàng bốn vòng trên màn Hôm nay (cột hẹp ở 402px). */
  sm: { box: "size-20", value: "text-title-3", learning: "text-headline", unit: "text-caption" },
} as const;

export interface ScoreRingProps {
  kind: ScoreKind;
  /** Điểm thực (Hồi phục, Giấc ngủ 0–100; Strain 0–21); null khi chưa tính được. */
  value: number | null;
  state: ScoreState;
  /** `lg` 160px cho màn giải thích; `md` 104px; `sm` 80px cho hàng bốn vòng trên màn Hôm nay. */
  size?: keyof typeof SIZE;
  /** Vị trí trong hàng vòng (0, 1, 2, 3) để lệch nhịp `--stagger-ring`. */
  order?: number;
  className?: string;
}

export function ScoreRing({ kind, value, state, size = "lg", order = 0, className }: ScoreRingProps) {
  const scored = state.kind !== "learning" && state.kind !== "unscored" && value !== null && Number.isFinite(value);
  const shownValue = scored ? value : null;
  const band = scored ? scoreBand(kind, shownValue) : null;
  const fraction = ringFraction(kind, shownValue, state);
  const sizes = SIZE[size];
  const label = describeScore(kind, shownValue, state, band ? spokenBand(kind, band) : undefined);
  const stroke = state.kind === "learning" ? "stroke-text-subtle" : band ? SCORE_COLOR_CLASSES[band.colorToken].stroke : "";

  return (
    <div
      role="img"
      aria-label={label}
      data-score={kind}
      data-state={state.kind}
      className={cn("flex min-w-0 flex-col items-center gap-2 text-center", className)}
    >
      <RingFace boxClass={sizes.box} fraction={fraction} strokeClass={stroke} order={order}>
        {state.kind === "learning" ? (
          <>
            <span className={cn("font-numeric text-text tabular-nums", sizes.learning)}>
              {`${dayProgress(state).collected}/${dayProgress(state).required}`}
            </span>
            <span className={cn("text-text-muted", sizes.unit)}>ngày</span>
          </>
        ) : (
          <span className="flex items-baseline">
            <span className={cn("font-numeric tabular-nums", sizes.value, scored ? "text-text" : "text-text-subtle")}>
              {formatScoreValue(kind, shownValue)}
            </span>
            {scored && kind === "recovery" ? <span className={cn("text-text-muted", sizes.unit)}>%</span> : null}
          </span>
        )}
      </RingFace>
      <span className="text-footnote font-semibold text-text-muted">{SCORE_LABELS[kind]}</span>
      {band ? <BandLabel kind={kind} info={band} /> : null}
      <CalibrationNotes state={state} align="center" />
    </div>
  );
}
