import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { RecoveryZoneSchema, ScoreCalibrationSchema, recoveryZoneOf } from "./score-common.js";
import { LoadBandSchema, ScoreFlagSchema } from "./scores.js";

const score100 = z.number().int().min(0).max(100);

/** Điểm `null` khi chưa đủ dữ liệu (đang học hoặc thiếu đêm ngủ). */
export const RecoveryScoreSchema = z
  .object({
    value: score100.nullable(),
    zone: RecoveryZoneSchema.nullable(),
    /** Cờ lý do của điểm (ví dụ `missing_hrv`), lấy từ `scores.components.flags`; rỗng khi chưa có dòng điểm. */
    flags: z.array(ScoreFlagSchema),
  })
  .refine((s) => (s.value === null ? s.zone === null : s.zone === recoveryZoneOf(s.value)), {
    message: "zone phải khớp ngưỡng của value (null khi value null)",
    path: ["zone"],
  })
  .meta({ id: "RecoveryScore" });

export const SleepScoreSchema = z
  .object({ value: score100.nullable(), flags: z.array(ScoreFlagSchema) })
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
    flags: z.array(ScoreFlagSchema),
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

/** Bốn dải Năng lượng theo Spec §17.2: 76–100 dồi dào, 51–75 ổn, 26–50 đang cạn, 0–25 cần nghỉ. */
export const ENERGY_BANDS = ["full", "ok", "low", "drained"] as const;
export const EnergyBandSchema = z.enum(ENERGY_BANDS).meta({ id: "EnergyBand" });
export type EnergyBand = z.infer<typeof EnergyBandSchema>;

/** Cận dưới của từng dải (số nguyên). */
export const ENERGY_BAND_MIN = { full: 76, ok: 51, low: 26, drained: 0 } as const;

/** Dải của một số Năng lượng nguyên 0–100. */
export function energyBandOf(value: number): EnergyBand {
  if (value >= ENERGY_BAND_MIN.full) return "full";
  if (value >= ENERGY_BAND_MIN.ok) return "ok";
  if (value >= ENERGY_BAND_MIN.low) return "low";
  return "drained";
}

/**
 * Năng lượng của ngày (giai đoạn 1: Body Battery của Garmin). `value` là mức mới nhất lúc `asOf`;
 * `max`/`min` là cao nhất/thấp nhất trong ngày. Ràng buộc: `band` khớp `value` theo §17.2; `value`
 * null thì `band` và `asOf` null; `final` nghĩa là dữ liệu được lấy sau khi ngày đã đóng (từ 00:00
 * ngày kế tiếp giờ Việt Nam), nên `value` là mức cuối ngày.
 */
export const EnergySchema = z
  .object({
    value: score100.nullable(),
    max: score100.nullable(),
    min: score100.nullable(),
    band: EnergyBandSchema.nullable(),
    source: z.literal("garmin"),
    /** Thời điểm dữ liệu của chính dòng ngày này, hiển thị "Garmin · 14:02"; `null` khi chưa có số. */
    asOf: IsoDateTimeSchema.nullable(),
    /** Dữ liệu được lấy sau khi ngày đã đóng: số là mức cuối ngày, hiển thị "Cuối ngày". */
    final: z.boolean(),
  })
  .refine((e) => (e.value === null ? e.band === null : e.band === energyBandOf(e.value)), {
    message: "band phải khớp ngưỡng của value (null khi value null)",
    path: ["band"],
  })
  .meta({
    id: "Energy",
    description:
      "Năng lượng của ngày (Body Battery Garmin). `band` khớp `value` theo §17.2; `value` null thì `band` và `asOf` null; `final` nghĩa là dữ liệu được lấy sau khi ngày đã đóng (từ 00:00 ngày kế tiếp giờ Việt Nam).",
  });
export type Energy = z.infer<typeof EnergySchema>;

/** Bốn dải Sleep Score của Garmin theo ngưỡng qualifier Garmin công bố: 90–100, 80–89, 60–79, dưới 60. */
export const GARMIN_SLEEP_BANDS = ["excellent", "good", "fair", "poor"] as const;
export const GarminSleepBandSchema = z.enum(GARMIN_SLEEP_BANDS).meta({ id: "GarminSleepBand" });
export type GarminSleepBand = z.infer<typeof GarminSleepBandSchema>;

/** Cận dưới của từng dải Sleep Score Garmin (số nguyên). */
export const GARMIN_SLEEP_BAND_MIN = { excellent: 90, good: 80, fair: 60, poor: 0 } as const;

/** Dải của một Sleep Score Garmin nguyên 0–100. */
export function garminSleepBandOf(value: number): GarminSleepBand {
  if (value >= GARMIN_SLEEP_BAND_MIN.excellent) return "excellent";
  if (value >= GARMIN_SLEEP_BAND_MIN.good) return "good";
  if (value >= GARMIN_SLEEP_BAND_MIN.fair) return "fair";
  return "poor";
}

/**
 * Điểm giấc ngủ hiển thị ở vòng Giấc ngủ của màn Hôm nay: Sleep Score của Garmin cho đêm thuộc ngày
 * sinh lý (`sleeps.vendor_score`, nguồn `sleep-daily: sleepScores.overall.value`). Khác `scores.sleep`
 * (điểm Giấc ngủ của Kinetiq, vẫn dùng nội bộ cho Hồi phục, nhu cầu ngủ và khuyến nghị). Ràng buộc:
 * `band` khớp `value` theo ngưỡng Garmin; `value` null thì `band` null.
 */
export const GarminSleepScoreSchema = z
  .object({
    value: score100.nullable(),
    band: GarminSleepBandSchema.nullable(),
    source: z.literal("garmin"),
  })
  .refine((s) => (s.value === null ? s.band === null : s.band === garminSleepBandOf(s.value)), {
    message: "band phải khớp ngưỡng của value (null khi value null)",
    path: ["band"],
  })
  .meta({
    id: "GarminSleepScore",
    description:
      "Sleep Score của Garmin cho đêm thuộc ngày sinh lý. `band` khớp `value` theo ngưỡng qualifier Garmin (90/80/60); `value` null thì `band` null.",
  });
export type GarminSleepScore = z.infer<typeof GarminSleepScoreSchema>;

/** Chín ô chỉ số của màn Hôm nay, theo thứ tự hiển thị. */
export const METRIC_TILE_KEYS = [
  "hrv_night",
  "resting_hr",
  "sleep_duration",
  "steps",
  "stress",
  "calories",
  "heart_rate",
  "vo2max",
  "fitness_age",
] as const;
export const MetricTileKeySchema = z.enum(METRIC_TILE_KEYS).meta({ id: "MetricTileKey" });
export type MetricTileKey = z.infer<typeof MetricTileKeySchema>;

/**
 * `level`: điểm Căng thẳng 0–100 của Garmin, không có đơn vị hiển thị. `ml_kg_min`: VO2 max, ml/kg/phút.
 * `years`: tuổi thể lực, năm.
 */
export const MetricUnitSchema = z
  .enum(["ms", "bpm", "min", "steps", "kcal", "level", "ml_kg_min", "years"])
  .meta({ id: "MetricUnit" });

export const MetricTileSchema = z
  .object({
    key: MetricTileKeySchema,
    value: z.number().nonnegative().nullable(),
    unit: MetricUnitSchema,
    /** Chênh lệch so với nền cá nhân, cùng đơn vị; `null` khi chưa có nền hoặc ô không so với nền. */
    deltaFromBaseline: z.number().nullable(),
    /**
     * Số thứ hai của ô: `calories` là calo vận động (kcal), `heart_rate` là nhịp tim cao nhất trong ngày
     * (`value` là thấp nhất), `fitness_age` là tuổi thật (năm); các ô khác `null`.
     */
    secondaryValue: z.number().nonnegative().nullable(),
    /** Nhãn mức Garmin giữ nguyên chuỗi nguồn trả (`balanced`, `stressful`…): chỉ ô `stress`; ô khác `null`. */
    qualifier: z.string().min(1).nullable(),
    /**
     * Ngày của số đo khi khác ngày đang xem: chỉ ô `vo2max` (ngày Garmin ước lượng) và `fitness_age` (ngày
     * Garmin tính); hai ô này lấy số gần nhất không muộn hơn ngày xem. `null` khi số đo là của đúng ngày xem
     * và với mọi ô khác.
     */
    asOfDate: LocalDateSchema.nullable(),
  })
  .meta({ id: "MetricTile" });
export type MetricTile = z.infer<typeof MetricTileSchema>;

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ phải có dạng HH:mm");

/** Một hoạt động trong ngày; `strain` null khi ngày chưa có điểm Strain. */
export const TodayActivitySchema = z
  .object({
    activityId: z.string().min(1),
    type: z.string().min(1),
    name: z.string().nullable(),
    startAt: IsoDateTimeSchema,
    durationMin: z.number().nonnegative(),
    strain: z
      .number()
      .min(0)
      .max(21)
      .refine((v) => Math.round(v * 10) / 10 === v, { message: "Strain chỉ có một chữ số thập phân" })
      .nullable(),
  })
  .meta({ id: "TodayActivity" });
export type TodayActivity = z.infer<typeof TodayActivitySchema>;

/** Luật ưu tiên cao nhất đã quyết định phần tập luyện (Spec §10.1). */
export const RECOMMENDATION_DRIVERS = [
  "illness",
  "hrv_low_streak",
  "rhr_high_streak",
  "resp_high",
  "strain_streak",
  "recovery_red",
  "recovery_yellow",
  "recovery_green_high_load",
  "recovery_green",
  "none",
] as const;
export const RecommendationDriverSchema = z.enum(RECOMMENDATION_DRIVERS).meta({ id: "RecommendationDriver" });
export type RecommendationDriver = z.infer<typeof RecommendationDriverSchema>;

export const RecommendationItemSchema = z
  .object({
    kind: z.enum(["training", "sleep", "recovery", "nutrition"]),
    text: z.string().min(1),
  })
  .meta({ id: "RecommendationItem" });
export type RecommendationItem = z.infer<typeof RecommendationItemSchema>;

/** Cảnh báo đang bật (Spec §9) kèm chuỗi số đã kích hoạt, ví dụ HRV `[58, 52, 49]`; dấu hiệu ốm không có chuỗi. */
export const RecommendationAlertSchema = z
  .object({
    code: z.enum(["illness", "hrv_low_streak", "rhr_high_streak", "resp_high"]),
    series: z.array(z.number()),
    unit: z.enum(["ms", "bpm", "brpm"]).nullable(),
    /** Nền cá nhân cùng đơn vị với `series` (HRV theo ms, không phải ln); `null` với dấu hiệu ốm. */
    baseline: z.number().nullable(),
  })
  .meta({ id: "RecommendationAlert" });

/** Luật đã bỏ qua vì thiếu đầu vào, kèm lý do để E8 và người kiểm thử đọc được. */
export const RecommendationSkippedSchema = z
  .object({ rule: z.string().min(1), reason: z.string().min(1) })
  .meta({ id: "RecommendationSkipped" });

/**
 * Mục tiêu phút cường độ tuần của Garmin (Spec §10.5): `doneMin` = Σ (phút vừa + 2 × phút mạnh) từ đầu tuần
 * (thứ Hai) tới hết ngày đang xem; `remainingMin = max(0, goalMin − doneMin)`.
 */
export const IntensityWeekSchema = z
  .object({
    /** Thứ Hai đầu tuần chứa ngày đang xem. */
    weekStart: LocalDateSchema,
    goalMin: z.number().int().positive(),
    doneMin: z.number().int().nonnegative(),
    remainingMin: z.number().int().nonnegative(),
  })
  .refine((w) => w.remainingMin === Math.max(0, w.goalMin - w.doneMin), {
    message: "remainingMin phải bằng max(0, goalMin − doneMin)",
    path: ["remainingMin"],
  })
  .meta({ id: "IntensityWeek" });
export type IntensityWeek = z.infer<typeof IntensityWeekSchema>;

/** Dữ kiện có cấu trúc đứng sau khuyến nghị; trợ lý AI (E8) chỉ viết lời từ đây, không đổi số. */
export const RecommendationFactsSchema = z
  .object({
    recoveryZone: RecoveryZoneSchema.nullable(),
    /** Điểm Hồi phục đã làm tròn. */
    recoveryScore: z.number().int().min(0).max(100).nullable(),
    alerts: z.array(RecommendationAlertSchema),
    acwr: z.number().nonnegative().nullable(),
    loadBand: LoadBandSchema.nullable(),
    /** Số ngày liên tiếp có Strain ≥ 14, tính tới ngày đang xem. */
    highStrainStreakDays: z.number().int().min(0),
    sleepDebtMin: z.number().nonnegative().nullable(),
    sleepConsistency: z.number().nullable(),
    bedtime: clockTime.nullable(),
    /** Phút cường độ của tuần Garmin chứa ngày xem, tính tới hết ngày đó; `null` khi thiếu mục tiêu hoặc số của ngày nào đó trong tuần. */
    intensityWeek: IntensityWeekSchema.nullable(),
    /** Nước nên uống trong ngày, ml; null khi chưa có cân nặng. */
    waterMl: z.number().int().nonnegative().nullable(),
    /** Môn tập nhiều nhất trong 28 ngày. */
    topSport28d: z.string().min(1).nullable(),
    skipped: z.array(RecommendationSkippedSchema),
  })
  .meta({ id: "RecommendationFacts" });
export type RecommendationFacts = z.infer<typeof RecommendationFactsSchema>;

/** Khuyến nghị trong ngày (Spec §10): hàm thuần `recommend()` của `@kinetiq/scoring` trả đúng dạng này. */
export const RecommendationSchema = z
  .object({
    /** `ready`: có dải Hồi phục; `insufficient_data`: chưa đủ dữ liệu để gợi ý. */
    status: z.enum(["ready", "insufficient_data"]),
    driver: RecommendationDriverSchema,
    headline: z.string().min(1),
    items: z.array(RecommendationItemSchema),
    targetStrain: z.object({ min: z.number().min(0).max(21).nullable(), max: z.number().min(0).max(21) }).nullable(),
    facts: RecommendationFactsSchema,
  })
  .refine((r) => r.status === "ready" || (r.driver === "none" && r.targetStrain === null), {
    message: "insufficient_data thì driver là none và không có Strain mục tiêu",
    path: ["status"],
  })
  .refine((r) => r.status === "insufficient_data" || r.facts.recoveryZone !== null, {
    message: "ready cần dải Hồi phục",
    path: ["facts", "recoveryZone"],
  })
  .refine(
    (r) =>
      r.facts.recoveryScore === null
        ? r.facts.recoveryZone === null
        : r.facts.recoveryZone === recoveryZoneOf(r.facts.recoveryScore),
    { message: "recoveryZone phải khớp ngưỡng của recoveryScore", path: ["facts", "recoveryZone"] },
  )
  .meta({ id: "Recommendation" });
export type Recommendation = z.infer<typeof RecommendationSchema>;

/** Phản hồi màn Hôm nay, ví dụ `GET /api/today?date=2026-12-01`. */
export const TodayResponseSchema = z
  .object({
    date: LocalDateSchema,
    timezone: z.string().min(1),
    algoVersion: z.string().min(1),
    scores: TodayScoresSchema,
    energy: EnergySchema,
    /** Điểm vòng Giấc ngủ trên màn Hôm nay (Sleep Score Garmin); `scores.sleep` là điểm Kinetiq dùng nội bộ. */
    sleepScore: GarminSleepScoreSchema,
    metrics: z
      .array(MetricTileSchema)
      .length(METRIC_TILE_KEYS.length)
      .refine((tiles) => new Set(tiles.map((t) => t.key)).size === tiles.length, {
        message: "mỗi key ô chỉ số chỉ xuất hiện một lần",
      }),
    calibration: ScoreCalibrationSchema,
    recommendation: RecommendationSchema,
    /** Hoạt động trong ngày, sắp theo `startAt` tăng dần. */
    activities: z.array(TodayActivitySchema).refine(
      (list) => list.every((a, i) => i === 0 || Date.parse(list[i - 1]!.startAt) <= Date.parse(a.startAt)),
      { message: "activities phải sắp theo startAt tăng dần" },
    ),
    /** Thời điểm dữ liệu được cập nhật gần nhất, hiển thị "Cập nhật lúc 14:02". */
    updatedAt: IsoDateTimeSchema,
  })
  .meta({ id: "TodayResponse" });
export type TodayResponse = z.infer<typeof TodayResponseSchema>;
