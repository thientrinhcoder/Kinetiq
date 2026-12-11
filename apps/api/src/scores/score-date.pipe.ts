import { HttpStatus, type PipeTransform } from "@nestjs/common";
import { LocalDateSchema } from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";

export const SCORE_DATE_MESSAGE = "Ngày phải có dạng YYYY-MM-DD và là ngày có thật, ví dụ 2026-12-01.";

/**
 * Kiểm tham số `:date` của `GET /api/scores/:date` bằng `LocalDateSchema`; sai thì `400 VALIDATION_FAILED`
 * cùng khuôn `ZodValidationPipe`, kèm câu tiếng Việt ở `details[0]` (path `date`).
 */
export class ScoreDatePipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const result = LocalDateSchema.safeParse(value);
    if (result.success) return result.data;
    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", [
      { path: "date", message: SCORE_DATE_MESSAGE },
    ]);
  }
}
