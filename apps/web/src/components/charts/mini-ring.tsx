import { energyBandOf, stressBandOf, type EnergyDay, type StressDay } from "@kinetiq/contracts";
import { CalendarClock, ChevronRight, Hourglass } from "lucide-react";
import Link from "next/link";
import { createElement, type CSSProperties, type ReactNode } from "react";
import { CalibrationNotes } from "@/components/score/calibration-notes";
import { SCORE_COLOR_CLASSES, scoreBand, scoreBandIcon, type ScoreBandInfo } from "@/components/score/score-bands";
import {
  CALIBRATION_MESSAGES,
  dayProgress,
  describeScore,
  formatScoreValue,
  ringFraction,
  SCORE_LABELS,
  type ScoreKind,
  type ScoreState,
} from "@/components/score/score-state";
import { cardVariants } from "@/components/ui/card";
import { EMPTY_VALUE, formatNumber } from "@/lib/format";
import { energyBandLabel, stressBandLabel } from "@/lib/metrics/labels";
import { cn } from "@/lib/utils";
import { energyCalibrationProgress } from "./chart-a11y";
import { ChartChip } from "./chart-frame";
import { CHART_TONE_CLASSES, energyTone, stressTone } from "./chart-tones";

/*
 * Vòng điểm nhỏ `sm` 56px cho thẻ tóm tắt trang `/chi-so` và đầu thẻ màn chi tiết (docs/design/charts.md §2).
 * Cùng quy tắc màu, trạng thái, câu đọc với `ScoreRing` (`describeScore`, `ringFraction`, `scoreBand`); chỉ
 * khác kích thước (bán kính 51, nét 12 trong `viewBox` 120) và bố cục hàng ngang. Không dùng hook.
 * Thêm biến thể mức 0–100 cho Năng lượng và Căng thẳng (§2 cuối): màu cung theo dải `energy-*`, `stress-*`,
 * chữ dải đi kèm để màu không là tín hiệu duy nhất.
 */

const VIEWBOX = 120;
const RADIUS = 51;
const STROKE = 12;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Nhãn dải có biểu tượng, như `BandLabel` của `ScoreRing`. */
function MiniBandLabel({ kind, info }: { kind: ScoreKind; info: ScoreBandInfo }) {
  const icon = createElement(scoreBandIcon(kind, info.band), {
    "aria-hidden": true,
    strokeWidth: 2.25,
    className: "mt-0.5 size-3.5 shrink-0",
  });
  return (
    <span className={cn("inline-flex min-w-0 items-start gap-1 text-caption font-semibold", SCORE_COLOR_CLASSES[info.colorToken].text)}>
      {icon}
      <span className="min-w-0">{info.label}</span>
    </span>
  );
}

interface MiniRingBase {
  /** Có thì cả thẻ là liên kết (cao ≥ 88, mũi tên `›`). */
  href?: string;
  /** Thứ tự trong danh sách để lệch nhịp `--stagger-ring`. */
  order?: number;
  /** Tên hiện bên phải vòng và đầu câu đọc; mặc định theo loại (`Hồi phục`, `Giấc ngủ`, `Strain`, ...). */
  name?: string;
  /** Dòng phụ dưới nhãn dải (`Cập nhật lúc 14:02`); cũng được đọc ở cuối câu đọc. */
  detail?: string;
  /** Vòng nằm trong thẻ khác: bỏ nền, đệm và chiều cao tối thiểu của thẻ riêng. */
  flat?: boolean;
  className?: string;
}

export type MiniRingProps = MiniRingBase &
  (
    | {
        kind: ScoreKind;
        /** Điểm thực; `null` khi chưa tính được. */
        value: number | null;
        state: ScoreState;
      }
    | {
        kind: "energy";
        /** Mức Năng lượng 5–100 hiện tại; `null` khi chưa có. */
        value: number | null;
        /** Đang hiệu chỉnh 3 ngày đầu thì thêm chip, vòng vẫn vẽ. */
        calibration?: EnergyDay["calibration"] | null;
      }
    | {
        kind: "stress";
        /** Căng thẳng trung bình 0–100; `null` khi chưa có. */
        value: number | null;
        /** Đang học 14 ngày thì thêm chip `Đang học cơ thể bạn (n/14 ngày)`. */
        calibration?: StressDay["calibration"] | null;
      }
  );

const LEVEL_NAMES = { energy: "Năng lượng", stress: "Căng thẳng" } as const;

interface RingView {
  fraction: number;
  strokeClass: string;
  center: ReactNode;
  name: string;
  band: ReactNode;
  notes: ReactNode;
  label: string;
}

function scoreView(kind: ScoreKind, value: number | null, state: ScoreState, name: string | undefined): RingView {
  const scored = state.kind !== "learning" && state.kind !== "unscored" && value !== null && Number.isFinite(value);
  const shownValue = scored ? value : null;
  const band = scored ? scoreBand(kind, shownValue) : null;
  const spokenBand = band ? (kind === "recovery" ? band.label : `mức ${band.label}`) : undefined;
  const progress = state.kind === "learning" ? dayProgress(state) : null;
  return {
    fraction: ringFraction(kind, shownValue, state),
    strokeClass: state.kind === "learning" ? "stroke-text-subtle" : band ? SCORE_COLOR_CLASSES[band.colorToken].stroke : "",
    center: progress ? (
      <span className="font-numeric text-caption text-text tabular-nums">{`${progress.collected}/${progress.required}`}</span>
    ) : (
      <span className={cn("font-numeric text-headline tabular-nums", scored ? "text-text" : "text-text-subtle")}>
        {formatScoreValue(kind, shownValue)}
      </span>
    ),
    name: name ?? SCORE_LABELS[kind],
    band: band ? <MiniBandLabel kind={kind} info={band} /> : null,
    notes: <CalibrationNotes state={state} align="start" />,
    label: describeScore(kind, shownValue, state, spokenBand, name),
  };
}

function levelView(props: Extract<MiniRingProps, { kind: "energy" | "stress" }>): RingView {
  const name = props.name ?? LEVEL_NAMES[props.kind];
  const value = props.value !== null && Number.isFinite(props.value) ? props.value : null;
  const band =
    value === null
      ? null
      : props.kind === "energy"
        ? { label: energyBandLabel(energyBandOf(value)), tone: energyTone(energyBandOf(value)) }
        : { label: stressBandLabel(stressBandOf(value)), tone: stressTone(stressBandOf(value)) };
  let note: string | null = null;
  if (props.kind === "energy" && props.calibration?.stage === "calibrating") {
    const { day, required } = energyCalibrationProgress(props.calibration);
    note = `Đang hiệu chỉnh (${day}/${required} ngày)`;
  }
  if (props.kind === "stress" && props.calibration?.stage === "learning") {
    note = CALIBRATION_MESSAGES.learning({ collected: props.calibration.daysCollected, required: props.calibration.daysRequired });
  }
  const sentences = [value === null || !band ? `${name}: chưa có dữ liệu.` : `${name} ${formatNumber(value)}, mức ${band.label}.`];
  if (note) sentences.push(`${note}.`);
  return {
    fraction: value === null ? 0 : Math.min(1, Math.max(0, value / 100)),
    strokeClass: band ? CHART_TONE_CLASSES[band.tone].stroke : "",
    center: (
      <span className={cn("font-numeric text-headline tabular-nums", value === null ? "text-text-subtle" : "text-text")}>
        {value === null ? EMPTY_VALUE : formatNumber(value)}
      </span>
    ),
    name,
    band: band ? <span className={cn("text-caption font-semibold", CHART_TONE_CLASSES[band.tone].text)}>{band.label}</span> : null,
    notes: note ? (
      <ChartChip icon={props.kind === "energy" ? <Hourglass strokeWidth={2.25} /> : <CalendarClock strokeWidth={2.25} />}>{note}</ChartChip>
    ) : null,
    label: sentences.join(" "),
  };
}

export function MiniRing(props: MiniRingProps) {
  const { href, order = 0, className, detail, flat = false } = props;
  const view = props.kind === "energy" || props.kind === "stress" ? levelView(props) : scoreView(props.kind, props.value, props.state, props.name);
  const label = detail ? `${view.label} ${detail}.` : view.label;
  const dataState =
    props.kind === "energy" || props.kind === "stress"
      ? props.value === null
        ? "empty"
        : props.calibration && props.calibration.stage !== "full" && props.calibration.stage !== "ready"
          ? "learning"
          : "full"
      : props.state.kind;

  const arcStyle = {
    "--ring-circumference": `${CIRCUMFERENCE}`,
    "--ring-offset": `${CIRCUMFERENCE * (1 - view.fraction)}`,
    strokeDasharray: `${CIRCUMFERENCE}`,
    strokeDashoffset: "var(--ring-offset)",
    animationDelay: `calc(var(--stagger-ring) * ${Math.max(0, Math.floor(order))})`,
  } as CSSProperties;

  const body = (
    <>
      <div aria-hidden="true" className="relative size-14 shrink-0">
        <svg aria-hidden="true" viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} className="size-full -rotate-90">
          <circle cx={VIEWBOX / 2} cy={VIEWBOX / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-ring-track" />
          {view.fraction > 0 ? (
            <circle
              cx={VIEWBOX / 2}
              cy={VIEWBOX / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeLinecap="round"
              className={cn("animate-ring-fill", view.strokeClass)}
              style={arcStyle}
            />
          ) : null}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center">{view.center}</span>
      </div>
      <span aria-hidden="true" className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="text-footnote font-semibold text-text-muted">{view.name}</span>
        {view.band}
        {view.notes}
        {detail ? <span className="text-caption text-text-subtle">{detail}</span> : null}
      </span>
      {href ? <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-subtle" /> : null}
    </>
  );

  const shared = {
    "data-chart": "score-ring-sm",
    "data-score": props.kind,
    "data-state": dataState,
  } as const;
  const layout = "flex-row items-center gap-3";

  if (href) {
    return (
      <Link href={href} aria-label={label} {...shared} className={cn(cardVariants({ interactive: true }), layout, "min-h-22", className)}>
        {body}
      </Link>
    );
  }
  return (
    <div
      role="img"
      aria-label={label}
      {...shared}
      className={flat ? cn("flex min-w-0 items-center gap-3", className) : cn(cardVariants(), layout, "min-h-22", className)}
    >
      {body}
    </div>
  );
}
