import { HttpStatus, type PipeTransform } from "@nestjs/common";
import {
  HEIGHT_CM_RANGE,
  SLEEP_NEED_BASE_RANGE,
  WEIGHT_KG_RANGE,
  UpdateProfileRequestSchema,
  type UpdateProfileRequest,
} from "@kinetiq/contracts";
import type { z } from "zod";
import { ApiException } from "../common/api-exception.js";

/** Lời giải thích tiếng Việt cho từng trường của thân `PUT /api/me/profile`. */
export const PROFILE_FIELD_MESSAGES: Readonly<Record<string, string>> = {
  birthYear: "Năm sinh phải là số nguyên từ 1900 đến năm hiện tại, hoặc null để xoá.",
  sex: "Giới tính chỉ nhận male, female hoặc unspecified.",
  sleepNeedBaseMin: `Nhu cầu ngủ nền phải là số phút nguyên từ ${SLEEP_NEED_BASE_RANGE.min} đến ${SLEEP_NEED_BASE_RANGE.max} (6 giờ 30 đến 9 giờ 30), hoặc null để dùng mặc định.`,
  weightKg: `Cân nặng phải là số kg từ ${WEIGHT_KG_RANGE.min} đến ${WEIGHT_KG_RANGE.max}, hoặc null để xoá.`,
  heightCm: `Chiều cao phải là số cm từ ${HEIGHT_CM_RANGE.min} đến ${HEIGHT_CM_RANGE.max}, hoặc null để xoá.`,
  smokingStatus: "Tình trạng hút thuốc chỉ nhận never, former, current hoặc unspecified.",
  smokingQuitYear: "Năm bỏ thuốc phải là số nguyên từ 1900 đến năm hiện tại, hoặc null để xoá.",
};

export const PROFILE_EMPTY_BODY_MESSAGE =
  "Cần gửi ít nhất một trường: birthYear, sex, sleepNeedBaseMin, weightKg, heightCm, smokingStatus hoặc smokingQuitYear.";
export const PROFILE_NOT_OBJECT_MESSAGE = "Thân yêu cầu phải là một đối tượng JSON.";

/**
 * Lỗi 400 `VALIDATION_FAILED` cho các vấn đề Zod của hồ sơ, `details[].message` là câu tiếng Việt theo từng
 * trường. Riêng `smokingQuitYear`, vấn đề ràng buộc chéo (chỉ đi với `former`, không trước năm sinh) giữ
 * câu của hợp đồng vì câu chung của trường không nói đúng lỗi.
 */
export function profileValidationException(issues: readonly z.core.$ZodIssue[]): ApiException {
  const details = issues.map((issue) => {
    const path = issue.path.map(String).join(".");
    const field = issue.path[0];
    const message =
      field === "smokingQuitYear" && issue.code === "custom"
        ? issue.message
        : typeof field === "string" && PROFILE_FIELD_MESSAGES[field]
          ? PROFILE_FIELD_MESSAGES[field]
          : issue.code === "invalid_type"
            ? PROFILE_NOT_OBJECT_MESSAGE
            : PROFILE_EMPTY_BODY_MESSAGE;
    return { path, message };
  });
  return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", details);
}

/**
 * Kiểm thân `PUT /api/me/profile` bằng `UpdateProfileRequestSchema`; sai thì `400 VALIDATION_FAILED`
 * cùng khuôn `ZodValidationPipe`, nhưng `details[].message` là câu tiếng Việt theo từng trường.
 * Trường lạ bị bỏ; thân chỉ có trường lạ coi như thân rỗng.
 */
export class ProfileBodyPipe implements PipeTransform<unknown, UpdateProfileRequest> {
  transform(value: unknown): UpdateProfileRequest {
    const result = UpdateProfileRequestSchema.safeParse(value);
    if (result.success) return result.data;
    throw profileValidationException(result.error.issues);
  }
}
