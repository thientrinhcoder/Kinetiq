import { BASELINE_DAYS_REQUIRED, type ScoreDay, type ScoreFlag } from "@kinetiq/contracts";
import { formatNumber } from "@/lib/format";

/*
 * Trạng thái hiệu chỉnh của một điểm hoặc một ô chỉ số, dùng chung cho `ScoreRing` và `MetricTile`.
 * Mô tả giao diện: docs/design/score-states.md.
 */

export type ScoreKind = "recovery" | "sleep" | "strain";

/** Cờ chất lượng làm điểm "Độ tin cậy thấp"; thứ tự ở đây là thứ tự hiển thị. */
export const LOW_CONFIDENCE_REASONS = ["low_wear_coverage", "missing_hrv", "activities_only"] as const satisfies readonly ScoreFlag[];
export type LowConfidenceReason = (typeof LOW_CONFIDENCE_REASONS)[number];

export const LOW_CONFIDENCE_REASON_LABELS: Record<LowConfidenceReason, string> = {
  low_wear_coverage: "Thiếu dữ liệu đeo",
  missing_hrv: "Thiếu HRV đêm qua",
  activities_only: "Chỉ tính buổi tập",
};

/**
 * - `learning`: nền cá nhân chưa đủ 7 ngày, chưa có điểm dựa trên nền.
 * - `provisional`: nền 7–13 ngày, điểm "Tạm tính".
 * - `full`: nền đủ 14 ngày.
 * `lowConfidence` không rỗng thì điểm thêm "Độ tin cậy thấp" kèm lý do; đi cùng `provisional` hoặc `full`.
 */
export type ScoreState =
  | { kind: "learning"; daysCollected: number; daysRequired?: number }
  | {
      kind: "provisional";
      daysCollected: number;
      daysRequired?: number;
      lowConfidence?: readonly LowConfidenceReason[];
    }
  | { kind: "full"; lowConfidence?: readonly LowConfidenceReason[] };

export const SCORE_LABELS: Record<ScoreKind, string> = {
  recovery: "Hồi phục",
  sleep: "Giấc ngủ",
  strain: "Strain",
};

/** Thang tối đa của từng điểm (Spec §4, §5, §6). */
export const SCORE_MAX: Record<ScoreKind, number> = { recovery: 100, sleep: 100, strain: 21 };

export const CALIBRATION_MESSAGES = {
  provisional: "Tạm tính",
  lowConfidence: "Độ tin cậy thấp",
  noScore: "Chưa có điểm",
  learning: (days: DayProgress) => `Đang học cơ thể bạn (${days.collected}/${days.required} ngày)`,
} as const;

export interface DayProgress {
  collected: number;
  required: number;
}

function clampFraction(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Số ngày đã có trên số ngày cần, kẹp vào `0…required`; số hỏng thành 0, `required` hỏng thành 14. */
export function dayProgress(state: { daysCollected: number; daysRequired?: number }): DayProgress {
  const required =
    typeof state.daysRequired === "number" && Number.isInteger(state.daysRequired) && state.daysRequired > 0
      ? state.daysRequired
      : BASELINE_DAYS_REQUIRED;
  const raw = Number.isFinite(state.daysCollected) ? Math.floor(state.daysCollected) : 0;
  return { collected: Math.min(required, Math.max(0, raw)), required };
}

/** Lý do độ tin cậy thấp đã bỏ trùng, theo thứ tự cố định. */
export function lowConfidenceReasons(state: ScoreState): LowConfidenceReason[] {
  if (state.kind === "learning" || !state.lowConfidence) return [];
  const present = new Set(state.lowConfidence);
  return LOW_CONFIDENCE_REASONS.filter((reason) => present.has(reason));
}

/** Phần cung đã tô, 0…1: điểm trên thang, hoặc ngày đã có trên 14 khi đang học. */
export function ringFraction(kind: ScoreKind, value: number | null, state: ScoreState): number {
  if (state.kind === "learning") {
    const days = dayProgress(state);
    return days.collected / days.required;
  }
  if (value === null) return 0;
  return clampFraction(value / SCORE_MAX[kind]);
}

/** Số hiển thị giữa vòng: Hồi phục, Giấc ngủ làm tròn số nguyên; Strain một chữ số thập phân. */
export function formatScoreValue(kind: ScoreKind, value: number | null): string {
  return formatNumber(value, { fractionDigits: kind === "strain" ? 1 : 0 });
}

/** Viết thường chữ đầu, giữ nguyên chữ viết tắt: "Thiếu HRV đêm qua" → "thiếu HRV đêm qua". */
function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Câu "ngày đã có" cho trình đọc màn hình: "5 trên 14 ngày". */
function spokenDays(days: DayProgress): string {
  return `${days.collected} trên ${days.required} ngày`;
}

/** Phần lời đọc về hiệu chỉnh, rỗng khi điểm đủ tin cậy. */
export function describeCalibration(state: ScoreState): string {
  if (state.kind === "learning") {
    return `Đang học cơ thể bạn, đã có ${spokenDays(dayProgress(state))} dữ liệu.`;
  }
  const parts: string[] = [];
  if (state.kind === "provisional") {
    parts.push(`Tạm tính, nền cá nhân mới có ${spokenDays(dayProgress(state))}.`);
  }
  const reasons = lowConfidenceReasons(state);
  if (reasons.length > 0) {
    const list = reasons.map((reason) => lowerFirst(LOW_CONFIDENCE_REASON_LABELS[reason])).join(", ");
    parts.push(`Độ tin cậy thấp: ${list}.`);
  }
  return parts.join(" ");
}

/**
 * Nhãn đầy đủ của vòng điểm cho trình đọc màn hình, ví dụ
 * "Hồi phục 76%, hồi phục tốt. Tạm tính, nền cá nhân mới có 9 trên 14 ngày."
 */
export function describeScore(kind: ScoreKind, value: number | null, state: ScoreState, bandLabel?: string): string {
  const name = SCORE_LABELS[kind];
  const calibration = describeCalibration(state);
  if (state.kind === "learning" || value === null || !Number.isFinite(value)) {
    return [`${name}: ${lowerFirst(CALIBRATION_MESSAGES.noScore)}.`, calibration].filter(Boolean).join(" ");
  }
  const formatted = formatScoreValue(kind, value);
  const amount = kind === "recovery" ? `${formatted}%` : `${formatted} trên ${SCORE_MAX[kind]}`;
  const head = bandLabel ? `${name} ${amount}, ${lowerFirst(bandLabel)}.` : `${name} ${amount}.`;
  return [head, calibration].filter(Boolean).join(" ");
}

type ScoreDetail = ScoreDay["recovery"] | ScoreDay["sleep"] | ScoreDay["strain"];

/**
 * Ánh xạ điểm từ `GET /api/scores/:date` sang `ScoreState`. Điểm chưa có trong giai đoạn học nền là
 * `learning`; điểm có `confidence: "provisional"` là `provisional`; cờ chất lượng thành lý do.
 */
export function scoreStateFromDetail(detail: Pick<ScoreDetail, "value" | "confidence" | "flags">, calibration: ScoreDay["calibration"]): ScoreState {
  if (detail.value === null && calibration.stage === "learning") {
    return { kind: "learning", daysCollected: calibration.daysCollected, daysRequired: calibration.daysRequired };
  }
  const lowConfidence = LOW_CONFIDENCE_REASONS.filter((reason) => detail.flags.includes(reason));
  if (detail.confidence === "provisional") {
    return {
      kind: "provisional",
      daysCollected: calibration.daysCollected,
      daysRequired: calibration.daysRequired,
      lowConfidence,
    };
  }
  return { kind: "full", lowConfidence };
}
