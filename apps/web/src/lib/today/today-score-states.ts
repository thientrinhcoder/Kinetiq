import { scoreBand } from "@/components/score/score-bands";
import type { ScoreKind, ScoreState } from "@/components/score/score-state";
import type { TodayResponse } from "@kinetiq/contracts";

// Nhãn dải và trạng thái của hai vòng điểm Kinetiq trên màn Hôm nay. Giấc ngủ (Garmin) và Năng lượng có dải
// riêng ở `components/score/garmin-sleep-bands.ts` và `energy-bands.ts`.

/** Nhãn dải của vòng: `Hồi phục tốt`, `Vừa`; chưa có điểm thì `null`. Ngưỡng nằm ở `score-bands`. */
export function ringLabel(kind: ScoreKind, value: number | null | undefined): string | null {
  return scoreBand(kind, value)?.label ?? null;
}

/**
 * Trạng thái của vòng Hồi phục và Strain trên màn Hôm nay. Màn này chỉ có hai trạng thái: có số (`full`)
 * hoặc chưa có số (`unscored`, hiện "—"). Giai đoạn học nền, "Tạm tính", "Độ tin cậy thấp" và lý do thiếu
 * dữ liệu không hiện ở đây (màn giải thích điểm vẫn hiện đủ); cờ và `calibration` của API vẫn còn nguyên.
 */
export function todayScoreStates({ scores }: Pick<TodayResponse, "scores">): Record<"recovery" | "strain", ScoreState> {
  const stateOf = (value: number | null): ScoreState => (value === null ? { kind: "unscored", reasons: [] } : { kind: "full" });
  return { recovery: stateOf(scores.recovery.value), strain: stateOf(scores.strain.value) };
}
