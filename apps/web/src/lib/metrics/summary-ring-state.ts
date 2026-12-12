import type { ScoreCalibration } from "@kinetiq/contracts";
import type { ScoreState } from "@/components/score/score-state";

/*
 * Trạng thái vòng điểm trong thẻ tóm tắt của màn chi tiết (docs/design/metrics-sleep.md mục 1.6) từ
 * `calibration` của phản hồi và điểm của ngày:
 * - chưa có điểm khi đang học: vòng `5/14` cung xám và chip "Đang học cơ thể bạn";
 * - chưa có điểm ngoài giai đoạn học: vòng `—`, không chip;
 * - có điểm khi nền 7–13 ngày: chip "Tạm tính";
 * - còn lại là điểm đầy đủ. Điểm có sẵn lúc đang học (Strain) vẫn hiện số: chip học nền do thẻ tự thêm.
 */
export function summaryRingState(calibration: ScoreCalibration, value: number | null): ScoreState {
  const { daysCollected, daysRequired } = calibration;
  if (value === null) {
    return calibration.stage === "learning"
      ? { kind: "learning", daysCollected, daysRequired }
      : { kind: "unscored", reasons: [] };
  }
  return calibration.stage === "provisional" ? { kind: "provisional", daysCollected, daysRequired } : { kind: "full" };
}

/** Điểm đã có số nhưng nền cá nhân vẫn đang học: thẻ thêm chip "Đang học cơ thể bạn (5/14 ngày)". */
export function learningWithValue(calibration: ScoreCalibration, value: number | null): ScoreState | null {
  if (value === null || calibration.stage !== "learning") return null;
  return { kind: "learning", daysCollected: calibration.daysCollected, daysRequired: calibration.daysRequired };
}
