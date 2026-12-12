import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { FiveZonesSchema, MetricValueSchema, checkMetricCoverage } from "./metrics.js";

// Chi tiết một hoạt động (`GET /api/activities/:id`). Không có toạ độ, địa danh hay đường chạy: hệ
// thống không tải tệp FIT và không lưu `start_lat/lon`; `route` luôn `unsupported`, giao diện ghi
// `Chưa hỗ trợ bản đồ`. Các object dùng `strictObject` để khoá thừa (ví dụ `lat`, `lon`) làm hỏng parse.

/** Dòng tổng của `splitSummaries` (trùng toàn buổi): API bỏ dòng này, schema từ chối. */
export const ACTIVITY_SPLIT_TOTAL_TYPES = ["INTERVAL_ACTIVE"] as const;

/**
 * Một dòng của `splitSummaries` của Garmin: **tổng theo loại đoạn**, không phải lap theo thời gian. Mỗi loại
 * (`RWD_RUN`, `RWD_WALK`, `RWD_STAND`, …) một dòng gộp `noOfSplits` đoạn; thứ tự các dòng không mang nghĩa
 * thời gian. Giao diện hiện ví dụ `Chạy · 26 đoạn · 15p`. Gói Personal không trả lap từng vòng.
 */
export const ActivitySplitSummarySchema = z
  .strictObject({
    /** Loại đoạn thô của Garmin (`splitType`), ví dụ `RWD_RUN`, `RWD_WALK`, `RWD_STAND`; không có dòng tổng. */
    splitType: z
      .string()
      .min(1)
      .refine((t) => !(ACTIVITY_SPLIT_TOTAL_TYPES as readonly string[]).includes(t), {
        message: "dòng tổng INTERVAL_ACTIVE không thuộc splitSummaries",
      }),
    /** Số đoạn được gộp (`noOfSplits`). */
    noOfSplits: z.number().int().min(1),
    /** Tổng thời lượng các đoạn (`duration` giây → phút). */
    durationMin: z.number().min(0),
    /** Tổng thời gian di chuyển (`movingDuration` giây → phút). */
    movingMin: z.number().min(0).nullable(),
    distanceM: z.number().min(0).nullable(),
    avgSpeedMps: z.number().min(0).nullable(),
    maxSpeedMps: z.number().min(0).nullable(),
    avgHr: z.number().positive().nullable(),
    maxHr: z.number().positive().nullable(),
    avgPowerW: z.number().min(0).nullable(),
    /** Guồng chân trung bình (`averageRunCadence`), bước/phút. */
    avgCadence: z.number().min(0).nullable(),
    elevationGainM: z.number().min(0).nullable(),
    elevationLossM: z.number().min(0).nullable(),
    kcal: z.number().min(0).nullable(),
  })
  .meta({ id: "ActivitySplitSummary" });
export type ActivitySplitSummary = z.infer<typeof ActivitySplitSummarySchema>;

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
    /**
     * Ngày sinh lý chứa giờ bắt đầu (Spec §2.1), `YYYY-MM-DD` giờ Việt Nam; có thể khác ngày lịch của
     * `startAt` (buổi 01:30 thuộc ngày trước), nên schema không đối chiếu hai trường.
     */
    date: LocalDateSchema,
    timezone: z.string().min(1),
    /** Buổi có kỷ lục cá nhân (`workout.is_pr`). */
    isPr: z.boolean(),
    /** Mọi mã giá trị đơn của màn chi tiết hoạt động (`workout.*` trong danh mục), theo thứ tự danh mục. */
    metrics: z.array(MetricValueSchema),
    /** Tổng theo loại đoạn (`workout.splits`), mỗi `splitType` một dòng. */
    splitSummaries: z
      .array(ActivitySplitSummarySchema)
      .refine((rows) => new Set(rows.map((r) => r.splitType)).size === rows.length, {
        message: "mỗi splitType chỉ một dòng",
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
