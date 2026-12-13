import { HttpStatus, type PipeTransform } from "@nestjs/common";
import {
  DEFAULT_TIMEZONE,
  HEIGHT_CM_RANGE,
  WEIGHT_KG_RANGE,
  UpdateProfileRequestSchema,
  type UpdateProfileRequest,
} from "@kinetiq/contracts";
import type { z } from "zod";
import { ApiException } from "../common/api-exception.js";

/** Năm hiện tại theo giờ Việt Nam, để câu lỗi năm sinh, năm bỏ thuốc đúng cả khi API chạy qua giao thừa. */
function currentVietnamYear(now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE, year: "numeric" }).format(now));
}

/**
 * Câu lỗi người dùng đọc được cho từng trường, đúng câu ở docs/design/health-profile.md; màn sửa hồ sơ
 * hiện nguyên câu này cạnh ô. Không dùng tên trường hay giá trị kỹ thuật (`null`, `male`).
 */
export function profileFieldMessages(year: number = currentVietnamYear()): Readonly<Record<string, string>> {
  return {
    birthYear: `Năm sinh phải từ 1900 đến ${year}.`,
    sex: "Hãy chọn Nam, Nữ hoặc Chưa trả lời.",
    sleepNeedBaseMin: "Nhu cầu ngủ phải từ 6g30p đến 9g30p.",
    weightKg: `Cân nặng phải từ ${WEIGHT_KG_RANGE.min} đến ${WEIGHT_KG_RANGE.max} kg.`,
    heightCm: `Chiều cao phải từ ${HEIGHT_CM_RANGE.min} đến ${HEIGHT_CM_RANGE.max} cm.`,
    smokingStatus: "Hãy chọn Chưa từng hút, Đã bỏ, Đang hút hoặc Chưa trả lời.",
    smokingQuitYear: `Năm bỏ thuốc phải từ 1900 đến ${year}.`,
  };
}

export const PROFILE_EMPTY_BODY_MESSAGE =
  "Cần gửi ít nhất một trường: birthYear, sex, sleepNeedBaseMin, weightKg, heightCm, smokingStatus hoặc smokingQuitYear.";
export const PROFILE_NOT_OBJECT_MESSAGE = "Thân yêu cầu phải là một đối tượng JSON.";

/**
 * Lỗi 400 `VALIDATION_FAILED` cho các vấn đề Zod của hồ sơ, `details[].message` là câu tiếng Việt theo từng
 * trường. Riêng `smokingQuitYear`, vấn đề ràng buộc chéo (chỉ đi với `former`, không trước năm sinh) giữ
 * câu của hợp đồng vì câu chung của trường không nói đúng lỗi.
 */
export function profileValidationException(issues: readonly z.core.$ZodIssue[]): ApiException {
  const fieldMessages = profileFieldMessages();
  const details = issues.map((issue) => {
    const path = issue.path.map(String).join(".");
    const field = issue.path[0];
    const message =
      field === "smokingQuitYear" && issue.code === "custom"
        ? issue.message
        : typeof field === "string" && fieldMessages[field]
          ? fieldMessages[field]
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
