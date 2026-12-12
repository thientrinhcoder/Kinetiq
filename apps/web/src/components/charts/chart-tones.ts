import {
  energyBandOf,
  METRIC_CATALOG,
  stressBandOf,
  type EnergyBand,
  type MetricCode,
  type StressBand,
} from "@kinetiq/contracts";
import { scoreBand } from "@/components/score/score-bands";
import { energyBandLabel, stressBandLabel } from "@/lib/metrics/labels";

/*
 * Màu nét theo ý nghĩa (docs/design/charts.md §1.2, §9). Lớp Tailwind viết nguyên văn để Tailwind quét
 * thấy; hậu tố dải trùng khoá enum của contracts. Không dùng `opacity`, `color-mix` hay `/50` cho dữ liệu.
 */

export type ChartTone =
  | "text"
  | "subtle"
  | "sleep"
  | "strain"
  | "recovery-good"
  | "recovery-fair"
  | "recovery-low"
  | `stress-${StressBand}`
  | `energy-${EnergyBand}`;

interface ToneClasses {
  fill: string;
  stroke: string;
  /** Nền ô màu chú giải. */
  bg: string;
  /** Chữ (nhãn dải trên `surface-raised`). */
  text: string;
}

export const CHART_TONE_CLASSES: Record<ChartTone, ToneClasses> = {
  text: { fill: "fill-text", stroke: "stroke-text", bg: "bg-text", text: "text-text" },
  subtle: { fill: "fill-text-subtle", stroke: "stroke-text-subtle", bg: "bg-text-subtle", text: "text-text-subtle" },
  sleep: { fill: "fill-sleep", stroke: "stroke-sleep", bg: "bg-sleep", text: "text-sleep" },
  strain: { fill: "fill-strain", stroke: "stroke-strain", bg: "bg-strain", text: "text-strain" },
  "recovery-good": { fill: "fill-recovery-good", stroke: "stroke-recovery-good", bg: "bg-recovery-good", text: "text-recovery-good" },
  "recovery-fair": { fill: "fill-recovery-fair", stroke: "stroke-recovery-fair", bg: "bg-recovery-fair", text: "text-recovery-fair" },
  "recovery-low": { fill: "fill-recovery-low", stroke: "stroke-recovery-low", bg: "bg-recovery-low", text: "text-recovery-low" },
  "stress-rest": { fill: "fill-stress-rest", stroke: "stroke-stress-rest", bg: "bg-stress-rest", text: "text-stress-rest" },
  "stress-low": { fill: "fill-stress-low", stroke: "stroke-stress-low", bg: "bg-stress-low", text: "text-stress-low" },
  "stress-medium": { fill: "fill-stress-medium", stroke: "stroke-stress-medium", bg: "bg-stress-medium", text: "text-stress-medium" },
  "stress-high": { fill: "fill-stress-high", stroke: "stroke-stress-high", bg: "bg-stress-high", text: "text-stress-high" },
  "energy-full": { fill: "fill-energy-full", stroke: "stroke-energy-full", bg: "bg-energy-full", text: "text-energy-full" },
  "energy-good": { fill: "fill-energy-good", stroke: "stroke-energy-good", bg: "bg-energy-good", text: "text-energy-good" },
  "energy-low": { fill: "fill-energy-low", stroke: "stroke-energy-low", bg: "bg-energy-low", text: "text-energy-low" },
  "energy-depleted": {
    fill: "fill-energy-depleted",
    stroke: "stroke-energy-depleted",
    bg: "bg-energy-depleted",
    text: "text-energy-depleted",
  },
};

export const stressTone = (band: StressBand): ChartTone => `stress-${band}`;
export const energyTone = (band: EnergyBand): ChartTone => `energy-${band}`;

const SUBTLE_CODES: ReadonlySet<MetricCode> = new Set<MetricCode>(["stress.avg"]);

/** Mã Năng lượng là một mức 0–100 (có dải); `self_charged`, `self_drained` là lượng nạp, tiêu nên không có. */
const ENERGY_LEVEL_CODES: ReadonlySet<MetricCode> = new Set<MetricCode>(["energy.self_wake", "energy.self_bed", "energy.self_min"]);
const STRESS_LEVEL_CODES: ReadonlySet<MetricCode> = new Set<MetricCode>(["stress.self_avg", "stress.self_sleep_avg"]);

/**
 * Dải Căng thẳng hoặc Năng lượng của một giá trị xu hướng: chữ cho chip dòng đọc số, màu cho cột và chip,
 * để màu không là tín hiệu duy nhất. Mã khác cho `null`.
 */
export function trendBandFor(code: MetricCode, value: number | null): { label: string; tone: ChartTone } | null {
  if (value === null) return null;
  if (STRESS_LEVEL_CODES.has(code)) {
    const band = stressBandOf(value);
    return { label: stressBandLabel(band), tone: stressTone(band) };
  }
  if (ENERGY_LEVEL_CODES.has(code)) {
    const band = energyBandOf(value);
    return { label: energyBandLabel(band), tone: energyTone(band) };
  }
  return null;
}

/** Màu của một cột hay đường xu hướng; điểm theo dải của chính giá trị đó. */
export function trendToneFor(code: MetricCode, value: number | null): ChartTone {
  if (code === "recovery.score") return scoreBand("recovery", value)?.colorToken ?? "text";
  const band = trendBandFor(code, value);
  if (band) return band.tone;
  if (STRESS_LEVEL_CODES.has(code) || code.startsWith("energy.self_")) return "text";
  if (SUBTLE_CODES.has(code) || code.startsWith("energy.vendor_")) return "subtle";
  if (code.startsWith("sleep.") || code.startsWith("nap.") || code.startsWith("sleep_need.")) return "sleep";
  if (code === "strain.day" || code.startsWith("load.")) return "strain";
  if (code.startsWith("hr.") && METRIC_CATALOG[code].screen === "strain") return "strain";
  return "text";
}
