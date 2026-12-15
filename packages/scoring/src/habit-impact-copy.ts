// Câu chữ của tác động thói quen (Spec §10.7). Chỉ nói "liên quan tới", "đi kèm", "thấp hơn/cao hơn trung bình";
// không bao giờ nói nhân quả. Mọi câu ở đây phải qua `hasForbiddenWord` (có test quét).
import type { HabitMetric } from "@kinetiq/contracts";

/** Từ nói nhân quả bị cấm trong mọi câu tác động thói quen. */
export const HABIT_IMPACT_FORBIDDEN_WORDS = ["gây ra", "làm cho", "khiến", "do", "vì"] as const;

/** Tên chỉ số của sáng hôm sau trong câu. */
export const HABIT_METRIC_LABELS: Record<HabitMetric, string> = {
  recovery: "Hồi phục",
  hrv: "HRV",
  sleep: "Giấc ngủ",
};

const UNIT_LABELS: Record<HabitMetric, string> = { recovery: "điểm", hrv: "ms", sleep: "điểm" };

/** Số một chữ số thập phân kiểu Việt Nam, bỏ `,0`: `9`, `9,5`. */
export function fmtHabitNumber(v: number): string {
  const rounded = Math.round(Math.abs(v) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(".", ",");
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Ranh giới từ theo chữ Unicode: `do` trong `độ` hay `dò` không bị tính, `do` đứng riêng thì bị tính.
const FORBIDDEN_PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${HABIT_IMPACT_FORBIDDEN_WORDS.map(escape).join("|")})(?![\\p{L}\\p{N}])`,
  "iu",
);

/** `true` khi `text` chứa một từ cấm đứng riêng (không phân biệt hoa thường). */
export function hasForbiddenWord(text: string): boolean {
  return FORBIDDEN_PATTERN.test(text.normalize("NFC"));
}

export interface HabitImpactSentenceInput {
  /** Tên mục nhật ký, ví dụ `Bia`. */
  name: string;
  metric: HabitMetric;
  /** Trung bình Có − trung bình Không, khác 0. */
  delta: number;
  withCount: number;
  withoutCount: number;
}

/**
 * Câu của chỉ số `clear`: "Bia liên quan tới HRV sáng hôm sau thấp hơn trung bình 9 ms (7 lần có, 21 lần không)."
 */
export function habitImpactSentence(input: HabitImpactSentenceInput): string {
  const direction = input.delta < 0 ? "thấp hơn" : "cao hơn";
  const label = HABIT_METRIC_LABELS[input.metric];
  const amount = `${fmtHabitNumber(input.delta)} ${UNIT_LABELS[input.metric]}`;
  return (
    `${input.name} liên quan tới ${label} sáng hôm sau ${direction} trung bình ${amount} ` +
    `(${input.withCount} lần có, ${input.withoutCount} lần không).`
  );
}
