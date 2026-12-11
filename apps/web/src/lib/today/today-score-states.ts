import type { TodayResponse } from "@kinetiq/contracts";
import { scoreBand } from "@/components/score/score-bands";
import type { ScoreKind, ScoreState } from "@/components/score/score-state";

// Nhãn dải và trạng thái hiệu chỉnh của ba vòng điểm trên màn Hôm nay.

/** Nhãn dải của vòng: `Hồi phục tốt`, `Tối ưu`, `Vừa`; chưa có điểm thì `null`. Ngưỡng nằm ở `score-bands`. */
export function ringLabel(kind: ScoreKind, value: number | null | undefined): string | null {
  return scoreBand(kind, value)?.label ?? null;
}

/**
 * Trạng thái của từng vòng từ `calibration` của `TodayResponse`. Đang học nền thì Hồi phục là `learning`
 * (Giấc ngủ và Strain vẫn có điểm); nền 7–13 ngày thì Hồi phục `provisional`; điểm `null` ngoài giai
 * đoạn học là `unscored` (hợp đồng chưa có cờ lý do nên chưa nêu lý do).
 */
export function todayScoreStates({ scores, calibration }: TodayResponse): Record<ScoreKind, ScoreState> {
  const { daysCollected, daysRequired } = calibration;
  const recovery: ScoreState =
    calibration.stage === "learning"
      ? { kind: "learning", daysCollected, daysRequired }
      : scores.recovery.value === null
        ? { kind: "unscored", reasons: [] }
        : calibration.stage === "provisional"
          ? { kind: "provisional", daysCollected, daysRequired }
          : { kind: "full" };
  const scored = (value: number | null): ScoreState => (value === null ? { kind: "unscored", reasons: [] } : { kind: "full" });
  return { recovery, sleep: scored(scores.sleep.value), strain: scored(scores.strain.value) };
}
