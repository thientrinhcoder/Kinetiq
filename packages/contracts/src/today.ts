import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";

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

const score100 = z.number().int().min(0).max(100);

/** Điểm `null` khi chưa đủ dữ liệu (đang học hoặc thiếu đêm ngủ). */
export const RecoveryScoreSchema = z
  .object({
    value: score100.nullable(),
    zone: RecoveryZoneSchema.nullable(),
  })
  .refine((s) => (s.value === null ? s.zone === null : s.zone === recoveryZoneOf(s.value)), {
    message: "zone phải khớp ngưỡng của value (null khi value null)",
    path: ["zone"],
  })
  .meta({ id: "RecoveryScore" });

export const SleepScoreSchema = z
  .object({ value: score100.nullable() })
  .meta({ id: "SleepScore" });

/** Strain 0–21, một chữ số thập phân. */
export const StrainScoreSchema = z
  .object({
    value: z
      .number()
      .min(0)
      .max(21)
      .refine((v) => Math.round(v * 10) / 10 === v, {
        message: "Strain chỉ có một chữ số thập phân",
      })
      .nullable(),
  })
  .meta({ id: "StrainScore" });

export const TodayScoresSchema = z
  .object({
    recovery: RecoveryScoreSchema,
    sleep: SleepScoreSchema,
    strain: StrainScoreSchema,
  })
  .meta({ id: "TodayScores" });
export type TodayScores = z.infer<typeof TodayScoresSchema>;

/** Bốn ô chỉ số của màn Hôm nay, theo thứ tự hiển thị. */
export const METRIC_TILE_KEYS = ["hrv_night", "resting_hr", "sleep_duration", "steps"] as const;
export const MetricTileKeySchema = z.enum(METRIC_TILE_KEYS).meta({ id: "MetricTileKey" });
export type MetricTileKey = z.infer<typeof MetricTileKeySchema>;

export const MetricUnitSchema = z.enum(["ms", "bpm", "min", "steps"]).meta({ id: "MetricUnit" });

export const MetricTileSchema = z
  .object({
    key: MetricTileKeySchema,
    value: z.number().nonnegative().nullable(),
    unit: MetricUnitSchema,
    /** Chênh lệch so với nền cá nhân, cùng đơn vị; `null` khi chưa có nền. */
    deltaFromBaseline: z.number().nullable(),
  })
  .meta({ id: "MetricTile" });
export type MetricTile = z.infer<typeof MetricTileSchema>;

export const CalibrationSchema = z
  .object({
    status: z.enum(["learning", "ready"]),
    daysCollected: z.number().int().min(0),
    daysRequired: z.literal(BASELINE_DAYS_REQUIRED),
  })
  .refine((c) => c.daysCollected <= c.daysRequired, {
    message: "daysCollected không vượt daysRequired",
    path: ["daysCollected"],
  })
  .refine((c) => (c.status === "ready") === (c.daysCollected >= c.daysRequired), {
    message: "status là ready khi và chỉ khi đủ số ngày",
    path: ["status"],
  })
  .meta({ id: "Calibration" });
export type Calibration = z.infer<typeof CalibrationSchema>;

/** Phản hồi màn Hôm nay (bản đầu), ví dụ `GET /api/today?date=2026-12-01`. */
export const TodayResponseSchema = z
  .object({
    date: LocalDateSchema,
    timezone: z.string().min(1),
    algoVersion: z.string().min(1),
    scores: TodayScoresSchema,
    metrics: z
      .array(MetricTileSchema)
      .length(METRIC_TILE_KEYS.length)
      .refine((tiles) => new Set(tiles.map((t) => t.key)).size === tiles.length, {
        message: "mỗi key ô chỉ số chỉ xuất hiện một lần",
      }),
    calibration: CalibrationSchema,
    /** Thời điểm dữ liệu được cập nhật gần nhất, hiển thị "Cập nhật lúc 14:02". */
    updatedAt: IsoDateTimeSchema,
  })
  .meta({ id: "TodayResponse" });
export type TodayResponse = z.infer<typeof TodayResponseSchema>;
