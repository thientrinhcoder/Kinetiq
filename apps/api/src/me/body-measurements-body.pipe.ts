import { HttpStatus, type PipeTransform } from "@nestjs/common";
import {
  BODY_MEASUREMENT_RANGES,
  MeasureDateSchema,
  UpsertBodyMeasurementRequestSchema,
  type BodyMeasurementField,
  type UpsertBodyMeasurementRequest,
} from "@kinetiq/contracts";
import type { z } from "zod";
import { ApiException } from "../common/api-exception.js";

const range = (field: BodyMeasurementField, label: string, unit: string, integer = false) => {
  const { min, max } = BODY_MEASUREMENT_RANGES[field];
  const fmt = (v: number) => String(v).replace(".", ",");
  return `${label} phải ${integer ? "là số nguyên " : ""}từ ${fmt(min)} đến ${fmt(max)}${unit}.`;
};

/** Câu tiếng Việt cho từng trường của thân `PUT /api/me/body-measurements/:date`. */
export const BODY_FIELD_MESSAGES: Readonly<Record<BodyMeasurementField, string>> = {
  weightKg: range("weightKg", "Cân nặng", " kg"),
  bodyFatPct: range("bodyFatPct", "Tỷ lệ mỡ", "%"),
  muscleMassKg: range("muscleMassKg", "Khối lượng cơ", " kg"),
  boneMassKg: range("boneMassKg", "Khối lượng xương", " kg"),
  bodyWaterPct: range("bodyWaterPct", "Tỷ lệ nước", "%"),
  visceralFat: range("visceralFat", "Mỡ nội tạng", "", true),
  metabolicAge: range("metabolicAge", "Tuổi trao đổi chất", " tuổi", true),
};

export const BODY_EMPTY_MESSAGE = "Cần nhập ít nhất một chỉ số của lần khám.";
export const BODY_UNKNOWN_FIELD_MESSAGE = "Trường này không nhập được; BMI tự tính từ cân nặng và chiều cao.";
export const BODY_NOT_OBJECT_MESSAGE = "Thân yêu cầu phải là một đối tượng JSON.";
export const BODY_DATE_MESSAGE = "Ngày đo phải có dạng YYYY-MM-DD và không sau hôm nay.";

function badRequest(details: Array<{ path: string; message: string }>): ApiException {
  return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", details);
}

/** Lỗi 400 `VALIDATION_FAILED` cho các vấn đề Zod của thân lần khám, câu tiếng Việt theo từng trường. */
export function bodyValidationException(issues: readonly z.core.$ZodIssue[]): ApiException {
  return badRequest(
    issues.flatMap((issue) => {
      if (issue.code === "unrecognized_keys") return issue.keys.map((key) => ({ path: key, message: BODY_UNKNOWN_FIELD_MESSAGE }));
      const path = issue.path.map(String).join(".");
      const field = issue.path[0] as BodyMeasurementField | undefined;
      const message =
        field && BODY_FIELD_MESSAGES[field]
          ? BODY_FIELD_MESSAGES[field]
          : issue.code === "invalid_type"
            ? BODY_NOT_OBJECT_MESSAGE
            : BODY_EMPTY_MESSAGE;
      return [{ path, message }];
    }),
  );
}

/** Kiểm thân `PUT /api/me/body-measurements/:date`; trường lạ (kể cả `bmi`) là 400. */
export class UpsertBodyMeasurementBodyPipe implements PipeTransform<unknown, UpsertBodyMeasurementRequest> {
  transform(value: unknown): UpsertBodyMeasurementRequest {
    const result = UpsertBodyMeasurementRequestSchema.safeParse(value);
    if (result.success) return result.data;
    throw bodyValidationException(result.error.issues);
  }
}

/** Kiểm tham số `:date`: ngày có thật, không sau hôm nay giờ Việt Nam. */
export class MeasureDateParamPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const result = MeasureDateSchema.safeParse(value);
    if (result.success) return result.data;
    throw badRequest([{ path: "date", message: BODY_DATE_MESSAGE }]);
  }
}
