import { recoveryZoneOf, type RecoveryZone, type ScoreKind } from "@kinetiq/contracts";
import { SLEEP } from "@kinetiq/scoring";
import {
  CircleCheck,
  CircleDashed,
  CircleMinus,
  Signal,
  SignalHigh,
  SignalLow,
  SignalMedium,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { RECOVERY_LEVELS } from "@/components/ui/badge";
import { EMPTY_VALUE, formatNumber } from "@/lib/format";

/*
 * Quy tắc hiển thị điểm: dải, nhãn chữ, màu, biểu tượng và cách làm tròn.
 * Tài liệu: docs/design/score-bands.md. Ngưỡng Hồi phục và Giấc ngủ lấy từ contracts và tham số
 * công thức, không chép lại ở đây. Màu không bao giờ là tín hiệu duy nhất: mỗi dải có chữ và
 * biểu tượng riêng.
 */

export type SleepBand = "optimal" | "sufficient" | "insufficient";
export type StrainBand = "rest" | "light" | "moderate" | "high" | "very_high";

export type ScoreBandByKind = { recovery: RecoveryZone; sleep: SleepBand; strain: StrainBand };
export type ScoreBand = ScoreBandByKind[ScoreKind];

/** Token màu trong apps/web/src/styles/tokens.css (không có tiền tố `--color-`). */
export type ScoreColorToken = "recovery-good" | "recovery-fair" | "recovery-low" | "sleep" | "strain";

export interface ScoreBandInfo<K extends ScoreKind = ScoreKind> {
  band: ScoreBandByKind[K];
  label: string;
  colorToken: ScoreColorToken;
}

/**
 * Mức Strain theo bảng Spec §6.3: mỗi giá trị mẫu của bảng (3,1 · 7,1 · 11,1 · 15,6 · 20,9) nằm
 * giữa một mức. Ngưỡng ở số nguyên để người dùng nhớ được; 10 trùng mốc bắt đầu bù nhu cầu ngủ
 * theo Strain (§5.1) và trần Strain mục tiêu khi Hồi phục đỏ (§6.5).
 */
export const STRAIN_LEVEL_MIN = { light: 6, moderate: 10, high: 14, veryHigh: 18 } as const;

/** Thang và số chữ số thập phân khi hiển thị. */
export const SCORE_SCALE: Record<ScoreKind, { max: number; fractionDigits: number }> = {
  recovery: { max: 100, fractionDigits: 0 },
  sleep: { max: 100, fractionDigits: 0 },
  strain: { max: 21, fractionDigits: 1 },
};

const RECOVERY_BANDS: Record<RecoveryZone, ScoreBandInfo<"recovery">> = {
  green: { band: "green", label: RECOVERY_LEVELS.good.label, colorToken: "recovery-good" },
  yellow: { band: "yellow", label: RECOVERY_LEVELS.fair.label, colorToken: "recovery-fair" },
  red: { band: "red", label: RECOVERY_LEVELS.low.label, colorToken: "recovery-low" },
};

const SLEEP_BANDS: Record<SleepBand, ScoreBandInfo<"sleep">> = {
  optimal: { band: "optimal", label: "Tối ưu", colorToken: "sleep" },
  sufficient: { band: "sufficient", label: "Đủ", colorToken: "sleep" },
  insufficient: { band: "insufficient", label: "Thiếu", colorToken: "sleep" },
};

const STRAIN_BANDS: Record<StrainBand, ScoreBandInfo<"strain">> = {
  rest: { band: "rest", label: "Ít vận động", colorToken: "strain" },
  light: { band: "light", label: "Nhẹ", colorToken: "strain" },
  moderate: { band: "moderate", label: "Vừa", colorToken: "strain" },
  high: { band: "high", label: "Cao", colorToken: "strain" },
  very_high: { band: "very_high", label: "Rất cao", colorToken: "strain" },
};

/** Biểu tượng đi kèm nhãn của từng dải, luôn hiển thị cùng chữ. */
export const SCORE_BAND_ICONS: { [K in ScoreKind]: Record<ScoreBandByKind[K], LucideIcon> } = {
  recovery: {
    green: RECOVERY_LEVELS.good.icon,
    yellow: RECOVERY_LEVELS.fair.icon,
    red: RECOVERY_LEVELS.low.icon,
  },
  sleep: { optimal: CircleCheck, sufficient: CircleMinus, insufficient: TriangleAlert },
  strain: { rest: CircleDashed, light: SignalLow, moderate: SignalMedium, high: SignalHigh, very_high: Signal },
};

/** Biểu tượng của một dải bất kỳ (dải không thuộc loại điểm thì ném lỗi). */
export function scoreBandIcon(kind: ScoreKind, band: ScoreBand): LucideIcon {
  const icon = (SCORE_BAND_ICONS[kind] as Partial<Record<ScoreBand, LucideIcon>>)[band];
  if (!icon) throw new RangeError(`Dải "${band}" không thuộc điểm ${kind}`);
  return icon;
}

/**
 * Lớp Tailwind tĩnh cho từng token (Tailwind không sinh lớp ghép chuỗi lúc chạy).
 * `text` cho số và nhãn trên bốn nền trung tính; `stroke` cho cung vòng điểm và `fill` cho thanh
 * tiến độ, cả hai đặt trên `ring-track` (cặp phi văn bản đã đo trong contrast-report.md).
 */
export const SCORE_COLOR_CLASSES: Record<ScoreColorToken, { text: string; stroke: string; fill: string }> = {
  "recovery-good": { text: "text-recovery-good", stroke: "stroke-recovery-good", fill: "bg-recovery-good" },
  "recovery-fair": { text: "text-recovery-fair", stroke: "stroke-recovery-fair", fill: "bg-recovery-fair" },
  "recovery-low": { text: "text-recovery-low", stroke: "stroke-recovery-low", fill: "bg-recovery-low" },
  sleep: { text: "text-sleep", stroke: "stroke-sleep", fill: "bg-sleep" },
  strain: { text: "text-strain", stroke: "stroke-strain", fill: "bg-strain" },
};

/** Tông `Badge` cho chip nhãn dải: Hồi phục theo dải, Giấc ngủ và Strain giữ màu chỉ số. */
export const SCORE_BADGE_TONES = {
  "recovery-good": "good",
  "recovery-fair": "fair",
  "recovery-low": "low",
  sleep: "sleep",
  strain: "strain",
} as const satisfies Record<ScoreColorToken, string>;

/** Tên điểm hiển thị. */
export const SCORE_KIND_LABELS: Record<ScoreKind, string> = {
  recovery: "Hồi phục",
  sleep: "Giấc ngủ",
  strain: "Strain",
};

/**
 * Giá trị đúng như sẽ hiển thị: kẹp vào thang rồi làm tròn (Hồi phục, Giấc ngủ số nguyên;
 * Strain một chữ số thập phân). Thiếu hoặc không hữu hạn trả `null`.
 * Dải luôn xếp theo giá trị này để số và màu không bao giờ lệch nhau (66,5 hiện 67 thì phải xanh).
 */
export function roundScore(kind: ScoreKind, value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const { max, fractionDigits } = SCORE_SCALE[kind];
  const clamped = Math.min(max, Math.max(0, value));
  const factor = 10 ** fractionDigits;
  return Math.round(clamped * factor) / factor;
}

function sleepBandOf(score: number): SleepBand {
  if (score >= SLEEP.bands.optimalMin) return "optimal";
  if (score >= SLEEP.bands.sufficientMin) return "sufficient";
  return "insufficient";
}

function strainBandOf(strain: number): StrainBand {
  if (strain >= STRAIN_LEVEL_MIN.veryHigh) return "very_high";
  if (strain >= STRAIN_LEVEL_MIN.high) return "high";
  if (strain >= STRAIN_LEVEL_MIN.moderate) return "moderate";
  if (strain >= STRAIN_LEVEL_MIN.light) return "light";
  return "rest";
}

/** Dải, nhãn chữ và token màu của một điểm; `null` khi chưa có điểm. */
export function scoreBand<K extends ScoreKind>(kind: K, value: number | null | undefined): ScoreBandInfo<K> | null;
export function scoreBand(kind: ScoreKind, value: number | null | undefined): ScoreBandInfo | null {
  const rounded = roundScore(kind, value);
  if (rounded === null) return null;
  switch (kind) {
    case "recovery":
      return RECOVERY_BANDS[recoveryZoneOf(rounded)];
    case "sleep":
      return SLEEP_BANDS[sleepBandOf(rounded)];
    case "strain":
      return STRAIN_BANDS[strainBandOf(rounded)];
  }
}

/** Mọi dải của một loại điểm, theo thứ tự từ cao xuống thấp, cho chú giải và trang thử. */
export const SCORE_BANDS: { [K in ScoreKind]: ScoreBandInfo<K>[] } = {
  recovery: [RECOVERY_BANDS.green, RECOVERY_BANDS.yellow, RECOVERY_BANDS.red],
  sleep: [SLEEP_BANDS.optimal, SLEEP_BANDS.sufficient, SLEEP_BANDS.insufficient],
  strain: [STRAIN_BANDS.very_high, STRAIN_BANDS.high, STRAIN_BANDS.moderate, STRAIN_BANDS.light, STRAIN_BANDS.rest],
};

/** Chuỗi hiển thị của điểm: `67`, `85`, `11,0`; thiếu thì `—`. */
export function formatScore(kind: ScoreKind, value: number | null | undefined): string {
  const rounded = roundScore(kind, value);
  if (rounded === null) return EMPTY_VALUE;
  return formatNumber(rounded, { fractionDigits: SCORE_SCALE[kind].fractionDigits });
}

/**
 * Nhãn cho trình đọc màn hình: "Hồi phục 67 phần trăm, Hồi phục tốt",
 * "Giấc ngủ 85 phần trăm, mức Tối ưu", "Strain 11,0 trên 21, mức Vừa", "Giấc ngủ: chưa có dữ liệu".
 */
export function scoreBandAriaLabel(kind: ScoreKind, value: number | null | undefined): string {
  const name = SCORE_KIND_LABELS[kind];
  const info = scoreBand(kind, value);
  if (!info) return `${name}: chưa có dữ liệu`;
  const shown = formatScore(kind, value);
  if (kind === "strain") return `${name} ${shown} trên 21, mức ${info.label}`;
  if (kind === "sleep") return `${name} ${shown} phần trăm, mức ${info.label}`;
  return `${name} ${shown} phần trăm, ${info.label}`;
}
