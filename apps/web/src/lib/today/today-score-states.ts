import type { ScoreFlag, TodayResponse } from "@kinetiq/contracts";
import { scoreBand } from "@/components/score/score-bands";
import { LOW_CONFIDENCE_REASONS, UNSCORED_REASONS, type ScoreKind, type ScoreState } from "@/components/score/score-state";

// Nhãn dải và trạng thái hiệu chỉnh của các vòng điểm (Năng lượng có dải riêng ở `components/score/energy-bands.ts`) trên màn Hôm nay.

/** Nhãn dải của vòng: `Hồi phục tốt`, `Tối ưu`, `Vừa`; chưa có điểm thì `null`. Ngưỡng nằm ở `score-bands`. */
export function ringLabel(kind: ScoreKind, value: number | null | undefined): string | null {
  return scoreBand(kind, value)?.label ?? null;
}

/**
 * Trạng thái của từng vòng từ `calibration` và `flags` của `TodayResponse`. Đang học nền thì Hồi phục là
 * `learning` (Giấc ngủ và Strain vẫn có điểm); nền 7–13 ngày thì Hồi phục `provisional`; điểm `null` ngoài
 * giai đoạn học là `unscored` kèm lý do từ cờ (`missing_hrv` thành "Thiếu HRV đêm qua", lời nằm ở
 * `score-state`); điểm có cờ chất lượng thêm "Độ tin cậy thấp" và lý do.
 */
export function todayScoreStates({ scores, calibration }: TodayResponse): Record<ScoreKind, ScoreState> {
  const { daysCollected, daysRequired } = calibration;
  const scored = (score: { value: number | null; flags: readonly ScoreFlag[] }, provisional: boolean): ScoreState => {
    if (score.value === null) return { kind: "unscored", reasons: UNSCORED_REASONS.filter((reason) => score.flags.includes(reason)) };
    const lowConfidence = LOW_CONFIDENCE_REASONS.filter((reason) => score.flags.includes(reason));
    return provisional ? { kind: "provisional", daysCollected, daysRequired, lowConfidence } : { kind: "full", lowConfidence };
  };
  const recovery: ScoreState =
    calibration.stage === "learning"
      ? { kind: "learning", daysCollected, daysRequired }
      : scored(scores.recovery, calibration.stage === "provisional");
  return { recovery, sleep: scored(scores.sleep, false), strain: scored(scores.strain, false) };
}
