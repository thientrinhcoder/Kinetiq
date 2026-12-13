import { z } from "zod";
import { DEFAULT_TIMEZONE, IsoDateTimeSchema, LocalDateSchema } from "./common.js";

// Số đo cơ thể người dùng tự nhập mỗi lần đi khám (`/api/me/body-measurements`). Mỗi ngày đo có tối đa một
// lần khám. Màn chỉ số và công thức lấy, với từng chỉ số, lần đo mới nhất của Garmin hoặc của lần khám;
// trùng ngày thì lần khám thắng.

/** Nguồn của một lần đo cơ thể: Garmin hoặc người dùng tự nhập (`manual`). */
export const BodyMeasurementSourceSchema = z.enum(["garmin", "manual"]).meta({ id: "BodyMeasurementSource" });
export type BodyMeasurementSource = z.infer<typeof BodyMeasurementSourceSchema>;

/** Cân nặng người dùng nhập, kg (đầu vào nước gợi ý và tải sức mạnh của Strain). */
export const WEIGHT_KG_RANGE = { min: 30, max: 250 } as const;

/** Khoảng hợp lệ của từng chỉ số tự nhập; `integer` là chỉ số nguyên (thang InBody, Tanita). */
export const BODY_MEASUREMENT_RANGES = {
  weightKg: { ...WEIGHT_KG_RANGE, integer: false },
  bodyFatPct: { min: 2, max: 70, integer: false },
  muscleMassKg: { min: 10, max: 120, integer: false },
  boneMassKg: { min: 0.5, max: 10, integer: false },
  bodyWaterPct: { min: 20, max: 80, integer: false },
  visceralFat: { min: 1, max: 59, integer: true },
  metabolicAge: { min: 10, max: 100, integer: true },
} as const;

export type BodyMeasurementField = keyof typeof BODY_MEASUREMENT_RANGES;
export const BODY_MEASUREMENT_FIELDS = Object.keys(BODY_MEASUREMENT_RANGES) as BodyMeasurementField[];

function fieldSchema(field: BodyMeasurementField) {
  const { min, max, integer } = BODY_MEASUREMENT_RANGES[field];
  const base = integer ? z.number().int() : z.number();
  return base.min(min).max(max).nullable();
}

const fields = Object.fromEntries(BODY_MEASUREMENT_FIELDS.map((f) => [f, fieldSchema(f)])) as {
  [K in BodyMeasurementField]: ReturnType<typeof fieldSchema>;
};

/** Ngày hôm nay theo giờ Việt Nam (YYYY-MM-DD). */
export function vietnamToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE }).format(now);
}

/** Ngày đo: không sau hôm nay theo giờ Việt Nam, tính ở mỗi lần kiểm. */
export const MeasureDateSchema = LocalDateSchema.refine((d) => d <= vietnamToday(), {
  message: "Ngày đo không được ở tương lai",
});

export const ManualBodyMeasurementSchema = z
  .object({ measureDate: LocalDateSchema, ...fields, updatedAt: IsoDateTimeSchema })
  .meta({ id: "ManualBodyMeasurement" });
export type ManualBodyMeasurement = z.infer<typeof ManualBodyMeasurementSchema>;

/** `GET /api/me/body-measurements`: các lần khám tự nhập, mới nhất trước. */
export const ManualBodyMeasurementListResponseSchema = z
  .object({ measurements: z.array(ManualBodyMeasurementSchema) })
  .meta({ id: "ManualBodyMeasurementListResponse" });
export type ManualBodyMeasurementListResponse = z.infer<typeof ManualBodyMeasurementListResponseSchema>;

/**
 * `PUT /api/me/body-measurements/:date`: thay cả lần khám của ngày đó. Trường bỏ trống hoặc `null` là không
 * đo; cần ít nhất một chỉ số.
 */
export const UpsertBodyMeasurementRequestSchema = z
  .object(Object.fromEntries(BODY_MEASUREMENT_FIELDS.map((f) => [f, fields[f].optional()])) as {
    [K in BodyMeasurementField]: z.ZodOptional<ReturnType<typeof fieldSchema>>;
  })
  .strict()
  .refine((body) => BODY_MEASUREMENT_FIELDS.some((f) => typeof body[f] === "number"), {
    message: "Cần nhập ít nhất một chỉ số",
  })
  .meta({ id: "UpsertBodyMeasurementRequest" });
export type UpsertBodyMeasurementRequest = z.infer<typeof UpsertBodyMeasurementRequestSchema>;

/** Một chỉ số cơ thể trên màn chỉ số lấy từ nguồn nào, đo ngày nào. */
export const BodyMetricProvenanceSchema = z
  .object({ source: BodyMeasurementSourceSchema, measureDate: LocalDateSchema })
  .meta({ id: "BodyMetricProvenance" });
export type BodyMetricProvenance = z.infer<typeof BodyMetricProvenanceSchema>;
