import { z } from "zod";
import { LocalDateSchema } from "./common.js";

// Trạng thái tập luyện (Spec §19): phần lưu ở `scores.components` của dòng `kind = training_status` và phản hồi
// `GET /api/training-status/:date`. Nhãn ước tính từ tải tập, VO2 max và HRV, không phải số của Garmin.

export const TrainingStatusLabelSchema = z
  .enum(["insufficient_data", "overreaching", "unproductive", "detraining", "recovery", "maintaining", "productive"])
  .meta({ id: "TrainingStatusLabel" });
export type TrainingStatusLabel = z.infer<typeof TrainingStatusLabelSchema>;

export const Vo2TrendSchema = z.enum(["up", "flat", "down", "unknown"]).meta({ id: "Vo2Trend" });
export type Vo2Trend = z.infer<typeof Vo2TrendSchema>;

export const TrainingLoadSourceSchema = z.enum(["garmin", "trimp", "missing"]).meta({ id: "TrainingLoadSource" });
export type TrainingLoadSource = z.infer<typeof TrainingLoadSourceSchema>;

export const TrainingStatusFlagSchema = z
  .enum(["session_load_missing", "trimp_fallback_used"])
  .meta({ id: "TrainingStatusFlag" });
export type TrainingStatusFlag = z.infer<typeof TrainingStatusFlagSchema>;

export const Vo2MaxMeasureSchema = z
  .object({ date: LocalDateSchema, value: z.number().positive() })
  .meta({ id: "Vo2MaxMeasure" });
export type Vo2MaxMeasure = z.infer<typeof Vo2MaxMeasureSchema>;

/** Một buổi tập trong 7 ngày cuối kèm nguồn của tải; `load` null khi thiếu cả Training Load lẫn TRIMP. */
export const TrainingSessionSchema = z
  .object({
    id: z.string(),
    type: z.string(),
    name: z.string().nullable(),
    date: LocalDateSchema,
    load: z.number().nonnegative().nullable(),
    source: TrainingLoadSourceSchema,
  })
  .meta({ id: "TrainingSession" });
export type TrainingSession = z.infer<typeof TrainingSessionSchema>;

/** `scores.components` của dòng `kind = training_status`; `value` của dòng là ACWR. */
export const StoredTrainingStatusComponentsSchema = z.object({
  label: TrainingStatusLabelSchema,
  rawLabel: TrainingStatusLabelSchema,
  rule: z.number().int().min(1).max(7),
  acwr: z.number().nonnegative(),
  acuteLoad: z.number().nonnegative(),
  chronicLoad: z.number().nonnegative(),
  chainDays: z.number().int().positive(),
  validSessions14d: z.number().int().nonnegative(),
  hrvStatus: z.string().nullable(),
  hrvBad: z.boolean(),
  vo2: z.object({
    trend: Vo2TrendSchema,
    delta: z.number().nullable(),
    first: Vo2MaxMeasureSchema.nullable(),
    last: Vo2MaxMeasureSchema.nullable(),
  }),
  sessions: z.array(TrainingSessionSchema),
  flags: z.array(TrainingStatusFlagSchema),
});
export type StoredTrainingStatusComponents = z.infer<typeof StoredTrainingStatusComponentsSchema>;

export const KinetiqTrainingStatusSchema = z
  .object({
    /** ACWR của tải buổi (số thực). */
    value: z.number().nonnegative().nullable(),
    confidence: z.enum(["provisional", "full"]).nullable(),
    ...StoredTrainingStatusComponentsSchema.shape,
  })
  .meta({ id: "KinetiqTrainingStatus" });
export type KinetiqTrainingStatus = z.infer<typeof KinetiqTrainingStatusSchema>;

/** Phản hồi `GET /api/training-status/:date`. `kinetiq` null khi ngày chưa có dòng điểm. */
export const TrainingStatusDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    kinetiq: KinetiqTrainingStatusSchema.nullable(),
  })
  .meta({ id: "TrainingStatusDay" });
export type TrainingStatusDay = z.infer<typeof TrainingStatusDaySchema>;

/** Dòng `scores` đã đọc, các cột cần để dựng `KinetiqTrainingStatus`. */
export interface TrainingStatusScoreRow {
  value: number | null;
  /** Kiểm bằng `KinetiqTrainingStatusSchema` khi ghép; giá trị lạ ném lỗi. */
  confidence: string | null;
  /** Nội dung cột jsonb, chưa kiểm; được kiểm bằng `StoredTrainingStatusComponentsSchema`. */
  components: unknown;
}

/** Ghép dòng `scores` thành `KinetiqTrainingStatus`. Ném lỗi khi `components` sai dạng (dữ liệu hỏng, nơi gọi trả 500). */
export function kinetiqTrainingStatusFromRow(row: TrainingStatusScoreRow): KinetiqTrainingStatus {
  const stored = StoredTrainingStatusComponentsSchema.parse(row.components);
  return KinetiqTrainingStatusSchema.parse({ ...stored, value: row.value, confidence: row.confidence });
}
