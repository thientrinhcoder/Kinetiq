import { HttpStatus, type PipeTransform } from "@nestjs/common";
import { SLEEP_NEED_BASE_RANGE, WEIGHT_KG_RANGE, UpdateProfileRequestSchema, type UpdateProfileRequest } from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";

/** Lời giải thích tiếng Việt cho từng trường của thân `PUT /api/me/profile`. */
export const PROFILE_FIELD_MESSAGES: Readonly<Record<string, string>> = {
  birthYear: "Năm sinh phải là số nguyên từ 1900 đến năm hiện tại, hoặc null để xoá.",
  sex: "Giới tính chỉ nhận male, female hoặc unspecified.",
  sleepNeedBaseMin: `Nhu cầu ngủ nền phải là số phút nguyên từ ${SLEEP_NEED_BASE_RANGE.min} đến ${SLEEP_NEED_BASE_RANGE.max} (6 giờ 30 đến 9 giờ 30), hoặc null để dùng mặc định.`,
  weightKg: `Cân nặng phải là số kg từ ${WEIGHT_KG_RANGE.min} đến ${WEIGHT_KG_RANGE.max}, hoặc null để xoá.`,
};

export const PROFILE_EMPTY_BODY_MESSAGE = "Cần gửi ít nhất một trường: birthYear, sex, sleepNeedBaseMin hoặc weightKg.";
export const PROFILE_NOT_OBJECT_MESSAGE = "Thân yêu cầu phải là một đối tượng JSON.";

/**
 * Kiểm thân `PUT /api/me/profile` bằng `UpdateProfileRequestSchema`; sai thì `400 VALIDATION_FAILED`
 * cùng khuôn `ZodValidationPipe`, nhưng `details[].message` là câu tiếng Việt theo từng trường.
 * Trường lạ bị bỏ; thân chỉ có trường lạ coi như thân rỗng.
 */
export class ProfileBodyPipe implements PipeTransform<unknown, UpdateProfileRequest> {
  transform(value: unknown): UpdateProfileRequest {
    const result = UpdateProfileRequestSchema.safeParse(value);
    if (result.success) return result.data;
    const details = result.error.issues.map((issue) => {
      const path = issue.path.map(String).join(".");
      const field = issue.path[0];
      const message =
        typeof field === "string" && PROFILE_FIELD_MESSAGES[field]
          ? PROFILE_FIELD_MESSAGES[field]
          : issue.code === "invalid_type"
            ? PROFILE_NOT_OBJECT_MESSAGE
            : PROFILE_EMPTY_BODY_MESSAGE;
      return { path, message };
    });
    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", details);
  }
}
