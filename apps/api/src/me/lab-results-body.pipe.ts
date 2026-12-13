import { HttpStatus, type PipeTransform } from "@nestjs/common";
import {
  CreateLabResultsRequestSchema,
  LAB_RESULTS_PER_REQUEST_MAX,
  UpdateLabResultRequestSchema,
  type CreateLabResultsRequest,
  type UpdateLabResultRequest,
} from "@kinetiq/contracts";
import type { z } from "zod";
import { ApiException } from "../common/api-exception.js";

/** Câu tiếng Việt cho từng trường của thân `POST` và `PATCH /api/me/lab-results`. */
export const LAB_FIELD_MESSAGES: Readonly<Record<string, string>> = {
  measuredOn: "Ngày đo phải có dạng YYYY-MM-DD, ví dụ 2026-12-05.",
  labName: "Nơi khám phải có từ 1 đến 120 ký tự, hoặc null để xoá.",
  source: "Nguồn chỉ nhận manual hoặc photo.",
  items: `Cần gửi từ 1 đến ${LAB_RESULTS_PER_REQUEST_MAX} dòng kết quả.`,
  analyte: "Chỉ số không nằm trong danh mục.",
  name: "Tên chỉ số phải có từ 1 đến 120 ký tự, hoặc null.",
  value: "Giá trị phải là một số.",
  unit: "Đơn vị phải là chuỗi tối đa 20 ký tự.",
  refLow: "Cận dưới khoảng tham chiếu phải là một số, hoặc null.",
  refHigh: "Cận trên khoảng tham chiếu phải là một số, hoặc null.",
  refText: "Khoảng tham chiếu nguyên văn phải có từ 1 đến 100 ký tự, hoặc null.",
};

export const LAB_NOT_OBJECT_MESSAGE = "Thân yêu cầu phải là một đối tượng JSON.";

/**
 * Lỗi 400 `VALIDATION_FAILED` cho các vấn đề Zod của thân kết quả xét nghiệm. `details[].message` là câu tiếng
 * Việt; lỗi ở một dòng của `items` có tiền tố "Dòng N: " (N tính từ 1). Ràng buộc chéo giữa các trường của
 * hợp đồng (tên bắt buộc với `other`, đơn vị theo danh mục, cận trên nhỏ hơn cận dưới) giữ nguyên câu của hợp đồng.
 */
export function labValidationException(issues: readonly z.core.$ZodIssue[]): ApiException {
  const details = issues.map((issue) => {
    const path = issue.path.map(String).join(".");
    const line = issue.path[0] === "items" && typeof issue.path[1] === "number" ? issue.path[1] + 1 : null;
    const field = String(issue.path[issue.path.length - 1] ?? "");
    const base =
      issue.code === "custom"
        ? issue.message
        : (LAB_FIELD_MESSAGES[field] ?? (issue.code === "invalid_type" ? LAB_NOT_OBJECT_MESSAGE : issue.message));
    return { path, message: line === null ? base : `Dòng ${line}: ${base}` };
  });
  return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", details);
}

/** Kiểm thân `POST /api/me/lab-results`; trường lạ (như `userId`) bị bỏ. */
export class CreateLabResultsBodyPipe implements PipeTransform<unknown, CreateLabResultsRequest> {
  transform(value: unknown): CreateLabResultsRequest {
    const result = CreateLabResultsRequestSchema.safeParse(value);
    if (result.success) return result.data;
    throw labValidationException(result.error.issues);
  }
}

/** Kiểm thân `PATCH /api/me/lab-results/:id`; `source` và trường lạ bị bỏ, thân không còn trường nào thì 400. */
export class UpdateLabResultBodyPipe implements PipeTransform<unknown, UpdateLabResultRequest> {
  transform(value: unknown): UpdateLabResultRequest {
    const result = UpdateLabResultRequestSchema.safeParse(value);
    if (result.success) return result.data;
    throw labValidationException(result.error.issues);
  }
}
