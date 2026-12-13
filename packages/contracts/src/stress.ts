import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";

// Căng thẳng trong ngày (Spec §16): phần lưu ở `scores.components` của dòng `kind = stress` và phản hồi
// `GET /api/stress/:date`. Điểm 0–100 ước tính từ nhịp tim, không phải số đo của thiết bị.

export const StressBandSchema = z.enum(["rest", "low", "medium", "high"]).meta({ id: "StressBand" });
export type StressBand = z.infer<typeof StressBandSchema>;

/** Cận trên (gồm cả cận) của dải Nghỉ · Thấp · Vừa theo điểm đã làm tròn; trên nữa là Cao (Spec §16.2). */
export const STRESS_BAND_MAX = { rest: 25, low: 50, medium: 75 } as const;

/** Dải của một điểm Căng thẳng; làm tròn về số nguyên trước khi xếp dải (Spec §2.5). */
export function stressBandOf(value: number): StressBand {
  const shown = Math.round(value);
  if (shown <= STRESS_BAND_MAX.rest) return "rest";
  if (shown <= STRESS_BAND_MAX.low) return "low";
  if (shown <= STRESS_BAND_MAX.medium) return "medium";
  return "high";
}

export const StressFlagSchema = z
  .enum(["provisional", "low_wear_coverage", "stress_not_computable", "default_profile_used"])
  .meta({ id: "StressFlag" });
export type StressFlag = z.infer<typeof StressFlagSchema>;

/** Giây theo dải; `activity` là thời gian vận động (không tính stress), `uncategorized` là phần không đo. */
export const StressDurationsSchema = z
  .object({
    rest: z.number().nonnegative(),
    low: z.number().nonnegative(),
    medium: z.number().nonnegative(),
    high: z.number().nonnegative(),
    activity: z.number().nonnegative(),
    uncategorized: z.number().nonnegative(),
  })
  .meta({ id: "StressDurations" });
export type StressDurations = z.infer<typeof StressDurationsSchema>;

/** Một ô 10 phút của chuỗi S(t); `value` null khi ô chỉ có mẫu vận động. */
export const StressPointSchema = z
  .object({
    ts: IsoDateTimeSchema,
    value: z.number().min(0).max(100).nullable(),
    state: z.enum(["scored", "motion"]),
  })
  .meta({ id: "StressPoint" });
export type StressPoint = z.infer<typeof StressPointSchema>;

/** `scores.components` của dòng `kind = stress`; `value` của dòng là `stress.avg`. */
export const StoredStressComponentsSchema = z.object({
  max: z.number().min(0).max(100).nullable(),
  sleepAvg: z.number().min(0).max(100).nullable(),
  durationSec: StressDurationsSchema,
  coverage: z.number().min(0).max(1),
  scoredSamples: z.number().int().nonnegative(),
  hrRestBpm: z.number().positive().nullable(),
  hrMaxBpm: z.number().positive().nullable(),
  series: z.array(StressPointSchema),
  flags: z.array(StressFlagSchema),
});
export type StoredStressComponents = z.infer<typeof StoredStressComponentsSchema>;

/** Số Garmin của ngày, chỉ để đối chiếu (`daily_metrics`); trường nào Garmin chưa trả thì null. */
export const GarminStressSchema = z
  .object({
    avg: z.number().min(0).max(100).nullable(),
    maxLevel: z.number().min(0).max(100).nullable(),
    qualifier: z.string().nullable(),
    durationSec: z.object({
      rest: z.number().nonnegative().nullable(),
      low: z.number().nonnegative().nullable(),
      medium: z.number().nonnegative().nullable(),
      high: z.number().nonnegative().nullable(),
      activity: z.number().nonnegative().nullable(),
      uncategorized: z.number().nonnegative().nullable(),
    }),
  })
  .meta({ id: "GarminStress" });
export type GarminStress = z.infer<typeof GarminStressSchema>;

export const KinetiqStressSchema = z
  .object({
    /** `stress.avg`, số thực; null khi ngày không có mẫu nào được tính. */
    value: z.number().min(0).max(100).nullable(),
    band: StressBandSchema.nullable(),
    confidence: z.enum(["provisional", "full"]).nullable(),
    /** `stress.max`: trung bình trượt 30 phút lớn nhất. */
    max: z.number().min(0).max(100).nullable(),
    /** `stress.sleep_avg`: căng thẳng khi ngủ đêm trước, báo riêng, không gộp vào `value`. */
    sleepAvg: z.number().min(0).max(100).nullable(),
    durationSec: StressDurationsSchema,
    coverage: z.number().min(0).max(1),
    scoredSamples: z.number().int().nonnegative(),
    hrRestBpm: z.number().positive().nullable(),
    hrMaxBpm: z.number().positive().nullable(),
    series: z.array(StressPointSchema),
    flags: z.array(StressFlagSchema),
  })
  .meta({ id: "KinetiqStress" });
export type KinetiqStress = z.infer<typeof KinetiqStressSchema>;

/** Phản hồi `GET /api/stress/:date`. `kinetiq` null khi ngày chưa có dòng điểm Căng thẳng. */
export const StressDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    kinetiq: KinetiqStressSchema.nullable(),
    garmin: GarminStressSchema,
  })
  .meta({ id: "StressDay" });
export type StressDay = z.infer<typeof StressDaySchema>;

/** Dòng `scores` đã đọc, các cột cần để dựng `KinetiqStress`. */
export interface StressScoreRow {
  value: number | null;
  /** Kiểm bằng `KinetiqStressSchema` khi ghép; giá trị lạ ném lỗi. */
  confidence: string | null;
  /** Nội dung cột jsonb, chưa kiểm; được kiểm bằng `StoredStressComponentsSchema`. */
  components: unknown;
}

/** Ghép dòng `scores` thành `KinetiqStress`. Ném lỗi khi `components` sai dạng (dữ liệu hỏng, nơi gọi trả 500). */
export function kinetiqStressFromRow(row: StressScoreRow): KinetiqStress {
  const stored = StoredStressComponentsSchema.parse(row.components);
  return KinetiqStressSchema.parse({
    ...stored,
    value: row.value,
    band: row.value === null ? null : stressBandOf(row.value),
    confidence: row.confidence,
  });
}
