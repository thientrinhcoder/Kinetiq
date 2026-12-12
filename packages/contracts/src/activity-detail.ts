import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { FiveZonesSchema, MetricValueSchema, checkMetricCoverage } from "./metrics.js";

// Chi tiết một hoạt động (`GET /api/activities/:id`). Không có toạ độ, địa danh hay đường chạy: hệ
// thống không tải tệp FIT và không lưu `start_lat/lon`; `route` luôn `unsupported`, giao diện ghi
// `Chưa hỗ trợ bản đồ`. Các object dùng `strictObject` để khoá thừa (ví dụ `lat`, `lon`) làm hỏng parse.

/**
 * Một đoạn của buổi tập theo `splitSummaries` của Garmin (gói Personal không trả lap từng vòng, chỉ có
 * số lap), sắp theo thứ tự trong buổi.
 */
export const ActivityLapSchema = z
  .strictObject({
    index: z.number().int().min(1),
    /** Loại đoạn thô của Garmin, ví dụ `RWD_RUN`, `RWD_WALK`, `RWD_STAND`; `null` khi không có. */
    type: z.string().min(1).nullable(),
    durationMin: z.number().min(0),
    distanceM: z.number().min(0).nullable(),
    avgSpeedMps: z.number().min(0).nullable(),
    avgHr: z.number().int().positive().nullable(),
    maxHr: z.number().int().positive().nullable(),
    avgPowerW: z.number().min(0).nullable(),
    avgCadence: z.number().min(0).nullable(),
    elevationGainM: z.number().min(0).nullable(),
    kcal: z.number().min(0).nullable(),
  })
  .meta({ id: "ActivityLap" });
export type ActivityLap = z.infer<typeof ActivityLapSchema>;

/** Cự ly của thời gian tốt nhất (`fastestSplit_1000`, `_1609`, `_5000`, `_10000`, `_21098`), mét. */
export const BEST_SPLIT_DISTANCES_M = [1000, 1609, 5000, 10000, 21098] as const;

export const BestSplitSchema = z
  .strictObject({
    distanceM: z.literal(BEST_SPLIT_DISTANCES_M),
    durationSec: z.number().positive(),
  })
  .meta({ id: "BestSplit" });
export type BestSplit = z.infer<typeof BestSplitSchema>;

/** Một nhóm bài sức mạnh (`summarizedExerciseSets`); khối lượng đổi từ gam sang kg. */
export const StrengthSetSchema = z
  .strictObject({
    category: z.string().min(1),
    subCategory: z.string().min(1).nullable(),
    sets: z.number().int().min(0),
    reps: z.number().int().min(0),
    maxWeightKg: z.number().min(0).nullable(),
    volumeKg: z.number().min(0).nullable(),
  })
  .meta({ id: "StrengthSet" });
export type StrengthSet = z.infer<typeof StrengthSetSchema>;

/** Một bước của giáo án đã chọn (`activity-workouts: [].steps[]`). */
export const PlanStepSchema = z
  .strictObject({
    order: z.number().int().min(1),
    /** Loại bước thô của Garmin, ví dụ `warmup`, `interval`, `recovery`, `cooldown`. */
    type: z.string().min(1),
    durationMin: z.number().min(0).nullable(),
    /** Mục tiêu của bước đã ghép thành chữ, ví dụ `Vùng 2`; `null` khi không có. */
    target: z.string().min(1).nullable(),
  })
  .meta({ id: "PlanStep" });
export type PlanStep = z.infer<typeof PlanStepSchema>;

/** Đường chạy: chốt không vẽ ở bản này, không có toạ độ. */
export const ActivityRouteSchema = z.strictObject({ status: z.literal("unsupported") }).meta({ id: "ActivityRoute" });

export const ActivityDetailSchema = z
  .strictObject({
    activityId: z.string().min(1),
    /** Loại hoạt động của Garmin (`activityType.typeKey`), ví dụ `running`, `strength_training`. */
    type: z.string().min(1),
    name: z.string().min(1).nullable(),
    startAt: IsoDateTimeSchema,
    /** Ngày sinh lý chứa giờ bắt đầu (Spec §2.1), `YYYY-MM-DD` giờ Việt Nam. */
    date: LocalDateSchema,
    timezone: z.string().min(1),
    /** Buổi có kỷ lục cá nhân (`workout.is_pr`). */
    isPr: z.boolean(),
    /** Mọi mã giá trị đơn của màn chi tiết hoạt động (`workout.*` trong danh mục), theo thứ tự danh mục. */
    metrics: z.array(MetricValueSchema),
    laps: z.array(ActivityLapSchema).refine((laps) => laps.every((l, i) => l.index === i + 1), {
      message: "laps phải đánh số liên tiếp từ 1",
    }),
    /** Thời gian theo năm vùng nhịp tim; `null` khi buổi tập không có nhịp tim. */
    hrZones: FiveZonesSchema.nullable(),
    /** Thời gian theo năm vùng công suất; `null` khi thiết bị không đo công suất. */
    powerZones: FiveZonesSchema.nullable(),
    bestSplits: z.array(BestSplitSchema),
    strengthSets: z.array(StrengthSetSchema),
    planSteps: z.array(PlanStepSchema),
    route: ActivityRouteSchema,
  })
  .superRefine((a, ctx) => checkMetricCoverage("activity", a.metrics, null, ctx))
  .meta({ id: "ActivityDetail" });
export type ActivityDetail = z.infer<typeof ActivityDetailSchema>;
