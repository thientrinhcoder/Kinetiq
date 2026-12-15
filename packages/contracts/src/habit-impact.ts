import { z } from "zod";
import { LocalDateSchema } from "./common.js";
import { JournalCategorySchema, JournalItemKindSchema } from "./journal.js";

// Tác động thói quen (`GET /api/me/journal/habit-impacts`, Spec §10.7): với mỗi mục nhật ký đang bật, không riêng
// tư, kiểu `check`, `dose` hoặc `quantity` (bỏ `sick`), so Hồi phục, HRV và Giấc ngủ của sáng D + 1 giữa ngày D có
// mục đó và ngày D đã ghi nhật ký mà không có. Tính khi đọc, không lưu bảng. Câu chữ chỉ nói "liên quan tới",
// "đi kèm", không bao giờ nói nhân quả.

/** Tham số của Spec §10.7. */
export const HABIT_IMPACT = {
  /** Cửa sổ xét, ngày, tính lùi từ hôm nay. */
  windowDays: 90,
  /** Số mẫu tối thiểu của mỗi nhóm (Có, Không) cho từng chỉ số. */
  minSamples: 5,
  /** Số lần bootstrap cho khoảng tin cậy 95%. */
  bootstrapRounds: 2_000,
  /** Ngưỡng ý nghĩa của |Δ|: Hồi phục 5 điểm, HRV 3 ms, Giấc ngủ 5 điểm. */
  thresholds: { recovery: 5, hrv: 3, sleep: 5 },
  /** Số thói quen "rõ" tối đa đưa vào khuyến nghị và tổng kết tuần. */
  maxInAdvice: 2,
} as const;

/** Kiểu mục nhật ký được xét; `scale`, `note` bị bỏ. */
export const HABIT_IMPACT_ITEM_KINDS = ["check", "dose", "quantity"] as const;

/** Ba chỉ số của sáng hôm sau. */
export const HABIT_METRICS = ["recovery", "hrv", "sleep"] as const;
export const HabitMetricSchema = z.enum(HABIT_METRICS).meta({ id: "HabitMetric" });
export type HabitMetric = z.infer<typeof HabitMetricSchema>;

/** Đơn vị của Δ: `point` (điểm 0–100) cho Hồi phục và Giấc ngủ, `ms` cho HRV. */
export const HabitMetricUnitSchema = z.enum(["point", "ms"]).meta({ id: "HabitMetricUnit" });
export type HabitMetricUnit = z.infer<typeof HabitMetricUnitSchema>;

/** Đơn vị cố định của từng chỉ số. */
export const HABIT_METRIC_UNITS: Record<HabitMetric, HabitMetricUnit> = { recovery: "point", hrv: "ms", sleep: "point" };

/**
 * `insufficient`: một trong hai nhóm dưới 5 mẫu, không có Δ. `unclear`: đủ mẫu nhưng khoảng tin cậy chứa 0 hoặc
 * |Δ| dưới ngưỡng, không có Δ. `clear`: có Δ và khoảng tin cậy 95%.
 */
export const HabitImpactStatusSchema = z.enum(["insufficient", "unclear", "clear"]).meta({ id: "HabitImpactStatus" });
export type HabitImpactStatus = z.infer<typeof HabitImpactStatusSchema>;

const sampleCount = z.number().int().nonnegative();

const counts = {
  /** Số sáng D + 1 có số đo của chỉ số này, sau ngày D có mục. */
  withCount: sampleCount,
  /** Số sáng D + 1 có số đo của chỉ số này, sau ngày D đã ghi nhật ký mà không có mục. */
  withoutCount: sampleCount,
  unit: HabitMetricUnitSchema,
};

const enoughSamples = (m: { withCount: number; withoutCount: number }): boolean =>
  m.withCount >= HABIT_IMPACT.minSamples && m.withoutCount >= HABIT_IMPACT.minSamples;

/**
 * Kết quả của một chỉ số. Chỉ `clear` có `delta` (trung bình Có − trung bình Không) và `ci95` (khoảng tin cậy 95%
 * không chứa 0, cận dưới trước); hai trạng thái còn lại không được mang số nào.
 */
export const HabitMetricImpactSchema = z
  .discriminatedUnion("status", [
    z.object({ status: z.literal("insufficient"), ...counts }).strict(),
    z.object({ status: z.literal("unclear"), ...counts }).strict(),
    z
      .object({
        status: z.literal("clear"),
        ...counts,
        delta: z.number().refine((v) => v !== 0, { message: "delta của clear phải khác 0" }),
        ci95: z.tuple([z.number(), z.number()]),
      })
      .strict(),
  ])
  .superRefine((m, ctx) => {
    if (m.status === "insufficient" && enoughSamples(m)) {
      ctx.addIssue({ code: "custom", path: ["status"], message: "đủ 5 mẫu mỗi nhóm thì không phải insufficient" });
    }
    if (m.status !== "insufficient" && !enoughSamples(m)) {
      ctx.addIssue({ code: "custom", path: ["status"], message: "dưới 5 mẫu một nhóm thì phải là insufficient" });
    }
    if (m.status === "clear") {
      const [low, high] = m.ci95;
      if (low > high) ctx.addIssue({ code: "custom", path: ["ci95"], message: "ci95 phải có cận dưới trước" });
      if (low <= 0 && high >= 0) ctx.addIssue({ code: "custom", path: ["ci95"], message: "ci95 của clear không được chứa 0" });
    }
  })
  .meta({ id: "HabitMetricImpact" });
export type HabitMetricImpact = z.infer<typeof HabitMetricImpactSchema>;

/**
 * Tác động của một thói quen. `withCount`, `withoutCount` là số ngày nhật ký trong cửa sổ ở nhóm Có và nhóm Không
 * (ngày `skipped` hoặc chưa ghi không vào nhóm nào); số mẫu của từng chỉ số có thể nhỏ hơn khi sáng hôm sau thiếu
 * số đo. `sentence` là câu "liên quan tới" của chỉ số rõ nhất, `null` khi không chỉ số nào `clear`.
 */
export const HabitImpactSchema = z
  .object({
    itemId: z.uuid(),
    name: z.string().min(1),
    category: JournalCategorySchema,
    kind: JournalItemKindSchema.extract(HABIT_IMPACT_ITEM_KINDS),
    withCount: sampleCount,
    withoutCount: sampleCount,
    metrics: z.object({
      recovery: HabitMetricImpactSchema,
      hrv: HabitMetricImpactSchema,
      sleep: HabitMetricImpactSchema,
    }),
    sentence: z.string().min(1).nullable(),
  })
  .superRefine((item, ctx) => {
    for (const metric of HABIT_METRICS) {
      const m = item.metrics[metric];
      if (m.unit !== HABIT_METRIC_UNITS[metric]) {
        ctx.addIssue({ code: "custom", path: ["metrics", metric, "unit"], message: `đơn vị của ${metric} phải là ${HABIT_METRIC_UNITS[metric]}` });
      }
      if (m.withCount > item.withCount || m.withoutCount > item.withoutCount) {
        ctx.addIssue({ code: "custom", path: ["metrics", metric], message: "số mẫu của chỉ số không vượt số ngày của nhóm" });
      }
      if (m.status === "clear" && Math.abs(m.delta) < HABIT_IMPACT.thresholds[metric]) {
        ctx.addIssue({ code: "custom", path: ["metrics", metric, "delta"], message: "|delta| dưới ngưỡng ý nghĩa thì phải là unclear" });
      }
    }
    const anyClear = HABIT_METRICS.some((metric) => item.metrics[metric].status === "clear");
    if ((item.sentence !== null) !== anyClear) {
      ctx.addIssue({ code: "custom", path: ["sentence"], message: "chỉ có câu khi có ít nhất một chỉ số clear" });
    }
  })
  .meta({ id: "HabitImpact" });
export type HabitImpact = z.infer<typeof HabitImpactSchema>;

/** `GET /api/me/journal/habit-impacts`: cửa sổ 90 ngày `[from, to]` (giờ Việt Nam), mỗi mục được xét một dòng. */
export const HabitImpactListResponseSchema = z
  .object({
    windowDays: z.literal(HABIT_IMPACT.windowDays),
    from: LocalDateSchema,
    to: LocalDateSchema,
    items: z.array(HabitImpactSchema),
  })
  .refine((r) => r.from <= r.to, { message: "from phải không sau to", path: ["from"] })
  .meta({ id: "HabitImpactListResponse" });
export type HabitImpactListResponse = z.infer<typeof HabitImpactListResponseSchema>;
