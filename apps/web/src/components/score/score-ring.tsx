import type { CSSProperties } from "react";
import { getRecoveryLevel, RECOVERY_LEVELS, type RecoveryLevel } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CalibrationNotes } from "./calibration-notes";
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
 * Chuyển động theo docs/design/motion.md: cung đặt sẵn giá trị cuối, `animate-ring-fill` chỉ khai báo
 * điểm đầu nên khi giảm chuyển động vòng hiện ngay giá trị cuối. Mô tả: docs/design/score-states.md.
 */

const VIEWBOX = 120;
const RADIUS = 52;
const STROKE = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const RECOVERY_STROKE: Record<RecoveryLevel, string> = {
  good: "stroke-recovery-good",
  fair: "stroke-recovery-fair",
  low: "stroke-recovery-low",
};

const RECOVERY_TEXT: Record<RecoveryLevel, string> = {
  good: "text-recovery-good",
  fair: "text-recovery-fair",
  low: "text-recovery-low",
};

/** Nhãn mức hồi phục có biểu tượng, được xuống dòng (cột hẹp không cắt "Cần nghỉ ngơi"). */
function RecoveryLevelLabel({ level }: { level: RecoveryLevel }) {
  const { label, icon: Icon } = RECOVERY_LEVELS[level];
  return (
    <span className={cn("inline-flex min-w-0 items-start gap-1 text-caption font-semibold", RECOVERY_TEXT[level])}>
      <Icon aria-hidden="true" strokeWidth={2.25} className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0">{label}</span>
    </span>
  );
}

const SIZE = {
  lg: { box: "size-40", value: "text-metric-xl", learning: "text-title-1", unit: "text-footnote" },
  md: { box: "size-26", value: "text-title-2", learning: "text-title-3", unit: "text-caption" },
} as const;

export interface ScoreRingProps {
  kind: ScoreKind;
  /** Điểm thực (Hồi phục, Giấc ngủ 0–100; Strain 0–21); null khi chưa tính được. */
  value: number | null;
  state: ScoreState;
  /** `lg` 160px cho màn giải thích; `md` 104px cho hàng ba vòng trên màn Hôm nay. */
  size?: keyof typeof SIZE;
  /** Vị trí trong hàng ba vòng (0, 1, 2) để lệch nhịp `--stagger-ring`. */
  order?: number;
  className?: string;
}

function strokeClass(kind: ScoreKind, value: number | null, state: ScoreState): string {
  if (state.kind === "learning") return "stroke-text-subtle";
  if (kind === "recovery") return value === null ? "" : RECOVERY_STROKE[getRecoveryLevel(value)];
  return kind === "sleep" ? "stroke-sleep" : "stroke-strain";
}

export function ScoreRing({ kind, value, state, size = "lg", order = 0, className }: ScoreRingProps) {
  const scored = state.kind !== "learning" && value !== null && Number.isFinite(value);
  const shownValue = scored ? value : null;
  const level = kind === "recovery" && shownValue !== null ? getRecoveryLevel(shownValue) : null;
  const fraction = ringFraction(kind, shownValue, state);
  const sizes = SIZE[size];
  const label = describeScore(kind, shownValue, state, level ? RECOVERY_LEVELS[level].label : undefined);

  const arcStyle = {
    "--ring-circumference": `${CIRCUMFERENCE}`,
    "--ring-offset": `${CIRCUMFERENCE * (1 - fraction)}`,
    strokeDasharray: `${CIRCUMFERENCE}`,
    strokeDashoffset: "var(--ring-offset)",
    animationDelay: `calc(var(--stagger-ring) * ${Math.max(0, Math.floor(order))})`,
  } as CSSProperties;

  return (
    <div
      role="img"
      aria-label={label}
      data-score={kind}
      data-state={state.kind}
      className={cn("flex min-w-0 flex-col items-center gap-2 text-center", className)}
    >
      <div className={cn("relative shrink-0", sizes.box)}>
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
              className={cn("animate-ring-fill", strokeClass(kind, shownValue, state))}
              style={arcStyle}
            />
          ) : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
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
        </div>
      </div>
      <span className="text-footnote font-semibold text-text-muted">{SCORE_LABELS[kind]}</span>
      {level ? <RecoveryLevelLabel level={level} /> : null}
      <CalibrationNotes state={state} align="center" />
    </div>
  );
}
