import { HttpStatus, type PipeTransform } from "@nestjs/common";
import {
  DEFAULT_TIMEZONE,
  HEIGHT_CM_RANGE,
  UpdateProfileRequestSchema,
  WEEKLY_INTENSITY_GOAL_RANGE,
  type UpdateProfileRequest,
} from "@kinetiq/contracts";
import type { z } from "zod";
import { ApiException } from "../common/api-exception.js";

/** Năm hiện tại theo giờ Việt Nam, để câu lỗi năm sinh, năm bỏ thuốc đúng cả khi API chạy qua giao thừa. */
function currentVietnamYear(now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE, year: "numeric" }).format(now));
}

/** Số nguyên có dấu chấm nghìn kiểu Việt Nam: `1.500`. */
const groupThousands = (v: number): string => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/**
 * Câu lỗi người dùng đọc được cho từng trường, đúng câu ở docs/design/health-profile.md; màn sửa hồ sơ
 * hiện nguyên câu này cạnh ô. Không dùng tên trường hay giá trị kỹ thuật (`null`, `male`).
 */
export function profileFieldMessages(year: number = currentVietnamYear()): Readonly<Record<string, string>> {
  return {
    birthYear: `Năm sinh phải từ 1900 đến ${year}.`,
    sex: "Hãy chọn Nam, Nữ hoặc Chưa trả lời.",
    sleepNeedBaseMin: "Nhu cầu ngủ phải từ 6g30p đến 9g30p.",
    heightCm: `Chiều cao phải từ ${HEIGHT_CM_RANGE.min} đến ${HEIGHT_CM_RANGE.max} cm.`,
    smokingStatus: "Hãy chọn Chưa từng hút, Đã bỏ, Đang hút hoặc Chưa trả lời.",
    smokingQuitYear: `Năm bỏ thuốc phải từ 1900 đến ${year}.`,
    weeklyIntensityGoalMin: `Mục tiêu phút cường độ phải là số nguyên từ ${WEEKLY_INTENSITY_GOAL_RANGE.min} đến ${groupThousands(WEEKLY_INTENSITY_GOAL_RANGE.max)} phút mỗi tuần.`,
    trainingGoal: "Hãy chọn Duy trì, Tăng cường hoặc Biohacking.",
    morningTime: "Giờ buổi sáng phải có dạng HH:MM, ví dụ 06:25.",
  };
}

export const PROFILE_EMPTY_BODY_MESSAGE =
  "Cần gửi ít nhất một trường: birthYear, sex, sleepNeedBaseMin, heightCm, smokingStatus, smokingQuitYear, " +
  "weeklyIntensityGoalMin, trainingGoal hoặc morningTime.";
export const PROFILE_NOT_OBJECT_MESSAGE = "Thân yêu cầu phải là một đối tượng JSON.";
/** Cân nặng không còn nằm trong hồ sơ: nhập theo từng lần khám (`/api/me/body-measurements`). */
export const PROFILE_WEIGHT_MOVED_MESSAGE = "Cân nặng nay nhập theo từng lần khám ở mục Số đo cơ thể.";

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
 * Trường lạ bị bỏ; thân chỉ có trường lạ coi như thân rỗng. Riêng `weightKg` (bản cũ của hồ sơ) trả 400 để
 * cân nặng không bị bỏ qua mà người dùng không biết.
 */
export class ProfileBodyPipe implements PipeTransform<unknown, UpdateProfileRequest> {
  transform(value: unknown): UpdateProfileRequest {
    if (value !== null && typeof value === "object" && "weightKg" in value) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", [
        { path: "weightKg", message: PROFILE_WEIGHT_MOVED_MESSAGE },
      ]);
    }
    const result = UpdateProfileRequestSchema.safeParse(value);
    if (result.success) return result.data;
    throw profileValidationException(result.error.issues);
  }
}
