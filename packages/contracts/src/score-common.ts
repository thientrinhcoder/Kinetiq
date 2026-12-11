import { z } from "zod";

// Nguyên liệu điểm dùng chung cho `today.ts` và `scores.ts`; tách ra để hai tệp không import vòng nhau.

/** Ngưỡng màu Hồi phục: xanh ≥ 67, vàng 34–66, đỏ ≤ 33. */
export const RECOVERY_ZONE_THRESHOLDS = { greenMin: 67, yellowMin: 34 } as const;

export const RecoveryZoneSchema = z.enum(["green", "yellow", "red"]).meta({ id: "RecoveryZone" });
export type RecoveryZone = z.infer<typeof RecoveryZoneSchema>;

export function recoveryZoneOf(score: number): RecoveryZone {
  if (score >= RECOVERY_ZONE_THRESHOLDS.greenMin) return "green";
  if (score >= RECOVERY_ZONE_THRESHOLDS.yellowMin) return "yellow";
  return "red";
}

/** Số ngày dữ liệu cần để có nền cá nhân. */
export const BASELINE_DAYS_REQUIRED = 14;

/** `learning`: dưới 7 ngày; `provisional`: 7–13 ngày ("Tạm tính"); `full`: từ 14 ngày. */
export const ScoreCalibrationSchema = z
  .object({
    stage: z.enum(["learning", "provisional", "full"]),
    daysCollected: z.number().int().min(0),
    daysRequired: z.literal(BASELINE_DAYS_REQUIRED),
  })
  .meta({ id: "ScoreCalibration" });
export type ScoreCalibration = z.infer<typeof ScoreCalibrationSchema>;
