import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { TrainingLoadSourceSchema } from "./training-status.js";

// Sẵn sàng tập (Spec §20): phần lưu ở `scores.components` của dòng `kind = readiness` và phản hồi
// `GET /api/readiness/:date`. Điểm 0–100 ước tính từ sáu thành phần, không phải số Training Readiness của Garmin.

export const ReadinessBandSchema = z.enum(["very_ready", "ready", "moderate", "low"]).meta({ id: "ReadinessBand" });
export type ReadinessBand = z.infer<typeof ReadinessBandSchema>;

/** Ngưỡng dưới của ba dải trên, theo điểm đã làm tròn (Spec §20.4); dưới ngưỡng cuối là "Nên nhẹ tay". */
export const READINESS_BAND_MIN = { veryReady: 80, ready: 60, moderate: 40 } as const;

/** Dải của một điểm Sẵn sàng tập; làm tròn về số nguyên trước khi xếp dải (Spec §2.5). */
export function readinessBandOf(value: number): ReadinessBand {
  const shown = Math.round(value);
  if (shown >= READINESS_BAND_MIN.veryReady) return "very_ready";
  if (shown >= READINESS_BAND_MIN.ready) return "ready";
  if (shown >= READINESS_BAND_MIN.moderate) return "moderate";
  return "low";
}

export const ReadinessKeySchema = z
  .enum(["recovery", "sleep_score", "sleep_debt", "load", "recovery_time", "stress"])
  .meta({ id: "ReadinessKey" });
export type ReadinessKey = z.infer<typeof ReadinessKeySchema>;

export const ReadinessFlagSchema = z
  .enum(["readiness_uncalibrated", "session_load_missing", "trimp_fallback_used"])
  .meta({ id: "ReadinessFlag" });
export type ReadinessFlag = z.infer<typeof ReadinessFlagSchema>;

/** Một thành phần có dữ liệu của điểm. `value` theo đơn vị của thành phần: %, điểm, phút, tỷ lệ ACWR, giờ hoặc z. */
export const ReadinessPartSchema = z
  .object({
    key: ReadinessKeySchema,
    value: z.number(),
    score: z.number().min(0).max(100),
    weight: z.number().positive(),
    share: z.number().positive().max(1),
    contribution: z.number().min(0).max(100),
  })
  .meta({ id: "ReadinessPart" });
export type ReadinessPart = z.infer<typeof ReadinessPartSchema>;

/** Buổi tập còn giờ hồi phục lúc thức dậy. */
export const ReadinessRecoverySessionSchema = z
  .object({
    id: z.string(),
    type: z.string(),
    name: z.string().nullable(),
    endAt: IsoDateTimeSchema,
    load: z.number().nonnegative(),
    source: TrainingLoadSourceSchema,
    needHours: z.number().nonnegative(),
    hoursSinceEnd: z.number().nonnegative(),
    remainingHours: z.number().positive(),
  })
  .meta({ id: "ReadinessRecoverySession" });
export type ReadinessRecoverySession = z.infer<typeof ReadinessRecoverySessionSchema>;

/** `scores.components` của dòng `kind = readiness`; `value` của dòng là điểm Sẵn sàng tập. */
export const StoredReadinessComponentsSchema = z.object({
  band: ReadinessBandSchema,
  parts: z.array(ReadinessPartSchema).min(4),
  missing: z.array(ReadinessKeySchema),
  recoveryHours: z.number().min(0).max(96),
  recoverySessions: z.array(ReadinessRecoverySessionSchema),
  wakeAt: IsoDateTimeSchema,
  flags: z.array(ReadinessFlagSchema),
});
export type StoredReadinessComponents = z.infer<typeof StoredReadinessComponentsSchema>;

export const KinetiqReadinessSchema = z
  .object({
    /** Điểm Sẵn sàng tập, số thực 0–100. */
    value: z.number().min(0).max(100),
    confidence: z.enum(["provisional", "full"]).nullable(),
    /** Nhãn "Tạm tính": chưa đủ ngày cảm nhận năng lượng để hiệu chỉnh trọng số, hoặc Hồi phục còn nền 7–13 ngày. */
    provisional: z.boolean(),
    ...StoredReadinessComponentsSchema.shape,
  })
  .meta({ id: "KinetiqReadiness" });
export type KinetiqReadiness = z.infer<typeof KinetiqReadinessSchema>;

/** Phản hồi `GET /api/readiness/:date`. `kinetiq` null khi ngày chưa có dòng điểm. */
export const ReadinessDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    kinetiq: KinetiqReadinessSchema.nullable(),
  })
  .meta({ id: "ReadinessDay" });
export type ReadinessDay = z.infer<typeof ReadinessDaySchema>;

/** Dòng `scores` đã đọc, các cột cần để dựng `KinetiqReadiness`. */
export interface ReadinessScoreRow {
  value: number | null;
  /** Kiểm bằng `KinetiqReadinessSchema` khi ghép; giá trị lạ ném lỗi. */
  confidence: string | null;
  /** Nội dung cột jsonb, chưa kiểm; được kiểm bằng `StoredReadinessComponentsSchema`. */
  components: unknown;
}

/** Ghép dòng `scores` thành `KinetiqReadiness`. Ném lỗi khi `components` sai dạng (dữ liệu hỏng, nơi gọi trả 500). */
export function kinetiqReadinessFromRow(row: ReadinessScoreRow): KinetiqReadiness {
  const stored = StoredReadinessComponentsSchema.parse(row.components);
  return KinetiqReadinessSchema.parse({
    ...stored,
    value: row.value,
    confidence: row.confidence,
    provisional: row.confidence !== "full" || stored.flags.includes("readiness_uncalibrated"),
  });
}
