import { stressBandOf, type StressBand, type StressDurations } from "@kinetiq/contracts";
import { EMPTY_VALUE, formatNumber } from "@/lib/format";

/*
 * Dải, nhãn, màu và định dạng của trang Căng thẳng (Spec §16.2). Làm tròn trước, xếp dải sau như các điểm
 * khác. Tài liệu: docs/design/stress-screen.md.
 */

export type StressColorToken = "stress-rest" | "stress-low" | "stress-medium" | "stress-high";

export interface StressBandInfo {
  band: StressBand;
  label: string;
  colorToken: StressColorToken;
  /** Khoảng điểm hiển thị, cho chú thích: `0–25`. */
  range: string;
}

export const STRESS_BAND_INFO: Record<StressBand, StressBandInfo> = {
  rest: { band: "rest", label: "Nghỉ", colorToken: "stress-rest", range: "0–25" },
  low: { band: "low", label: "Thấp", colorToken: "stress-low", range: "26–50" },
  medium: { band: "medium", label: "Vừa", colorToken: "stress-medium", range: "51–75" },
  high: { band: "high", label: "Cao", colorToken: "stress-high", range: "76–100" },
};

/** Bốn dải theo thứ tự hiển thị, từ Nghỉ tới Cao. */
export const STRESS_BANDS: readonly StressBand[] = ["rest", "low", "medium", "high"];

/** Lớp Tailwind tĩnh cho từng token (Tailwind không sinh lớp ghép chuỗi lúc chạy). */
export const STRESS_COLOR_CLASSES: Record<StressColorToken, { text: string; bg: string; stroke: string; fill: string }> = {
  "stress-rest": { text: "text-stress-rest", bg: "bg-stress-rest", stroke: "stroke-stress-rest", fill: "fill-stress-rest" },
  "stress-low": { text: "text-stress-low", bg: "bg-stress-low", stroke: "stroke-stress-low", fill: "fill-stress-low" },
  "stress-medium": { text: "text-stress-medium", bg: "bg-stress-medium", stroke: "stroke-stress-medium", fill: "fill-stress-medium" },
  "stress-high": { text: "text-stress-high", bg: "bg-stress-high", stroke: "stroke-stress-high", fill: "fill-stress-high" },
};

/** Số đúng như sẽ hiển thị: kẹp vào 0–100 rồi làm tròn; thiếu hoặc không hữu hạn trả `null`. */
export function roundStress(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(Math.min(100, Math.max(0, value)));
}

/** Dải của số Căng thẳng (xếp theo số đã làm tròn); `null` khi chưa có số. */
export function stressBand(value: number | null | undefined): StressBandInfo | null {
  const rounded = roundStress(value);
  return rounded === null ? null : STRESS_BAND_INFO[stressBandOf(rounded)];
}

/** Chuỗi hiển thị: `36`; thiếu thì `—`. */
export function formatStress(value: number | null | undefined): string {
  const rounded = roundStress(value);
  return rounded === null ? EMPTY_VALUE : formatNumber(rounded);
}

/** Thời gian từ giây: 22.320 → `6 giờ 12 phút`, 2.700 → `45 phút`, 0 → `0 phút`; thiếu → `—`. */
export function formatSeconds(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return EMPTY_VALUE;
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} phút`;
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}

/** Phần trăm một dải trong tổng bốn dải có điểm; `null` khi cả bốn dải đều 0. */
export function bandShares(durations: StressDurations): Record<StressBand, number> | null {
  const total = STRESS_BANDS.reduce((sum, band) => sum + durations[band], 0);
  if (!(total > 0)) return null;
  return {
    rest: (durations.rest / total) * 100,
    low: (durations.low / total) * 100,
    medium: (durations.medium / total) * 100,
    high: (durations.high / total) * 100,
  };
}
