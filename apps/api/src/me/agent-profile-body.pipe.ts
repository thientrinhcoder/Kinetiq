import { HttpStatus, type PipeTransform } from "@nestjs/common";
import { AGENT_PROFILE_LIMITS, PutAgentProfileRequestSchema, type PutAgentProfileRequest } from "@kinetiq/contracts";
import type { z } from "zod";
import { ApiException } from "../common/api-exception.js";

/** Câu lỗi người dùng đọc được theo trường của hồ sơ an toàn; không lộ câu tiếng Anh của Zod hay tên giá trị kỹ thuật. */
export const AGENT_PROFILE_FIELD_MESSAGES: Readonly<Record<string, string>> = {
  hrMedication: "Hãy chọn một mục thuốc ảnh hưởng nhịp tim.",
  conditions: "Bệnh nền phải chọn trong danh sách, không trùng.",
  injuries: `Tối đa ${AGENT_PROFILE_LIMITS.injuriesMax} chấn thương, mỗi chấn thương chọn vùng trong danh sách.`,
  pregnant: "Hãy chọn có hoặc không cho mục mang thai.",
};
export const AGENT_PROFILE_NOTE_MESSAGE = `Ghi chú chấn thương dài 1–${AGENT_PROFILE_LIMITS.injuryNoteMax} ký tự.`;
export const AGENT_PROFILE_OTHER_NOTE_MESSAGE = "Chấn thương vùng khác cần ghi chú.";
/** Tên tiếng Việt của từng trường, cho câu "thiếu trường". */
const AGENT_PROFILE_FIELD_NAMES: Readonly<Record<string, string>> = {
  hrMedication: "thuốc ảnh hưởng nhịp tim",
  conditions: "bệnh nền",
  injuries: "chấn thương",
  pregnant: "mang thai",
};
/** Câu khi thân yêu cầu không có trường bắt buộc: nói đúng trường nào thiếu, không nói về giới hạn của trường. */
export const agentProfileMissingFieldMessage = (field: string): string =>
  `Thiếu trường ${field} (${AGENT_PROFILE_FIELD_NAMES[field] ?? field}).`;
export const AGENT_PROFILE_BODY_MESSAGE =
  "Cần gửi đủ hrMedication, conditions, injuries và pregnant, không kèm trường khác.";

/**
 * Lỗi 400 `VALIDATION_FAILED` cho các vấn đề Zod của hồ sơ an toàn, mỗi vấn đề một câu tiếng Việt theo trường. `body`
 * là thân yêu cầu gốc, để phân biệt trường vắng mặt với trường có giá trị sai.
 */
export function agentProfileValidationException(issues: readonly z.core.$ZodIssue[], body?: unknown): ApiException {
  const record = typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  const details = issues.map((issue) => {
    const path = issue.path.map(String).join(".");
    const field = issue.path[0];
    const leaf = issue.path[issue.path.length - 1];
    let message: string;
    if (record !== null && issue.path.length === 1 && typeof field === "string" && AGENT_PROFILE_FIELD_NAMES[field] && !(field in record)) {
      message = agentProfileMissingFieldMessage(field);
    } else if (field === "injuries" && leaf === "note") {
      message = issue.code === "custom" ? AGENT_PROFILE_OTHER_NOTE_MESSAGE : AGENT_PROFILE_NOTE_MESSAGE;
    } else if (typeof field === "string" && AGENT_PROFILE_FIELD_MESSAGES[field]) {
      message = AGENT_PROFILE_FIELD_MESSAGES[field];
    } else {
      message = AGENT_PROFILE_BODY_MESSAGE;
    }
    return { path, message };
  });
  return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", details);
}

/**
 * Kiểm thân `PUT /api/me/agent-profile` bằng `PutAgentProfileRequestSchema` (thay cả hồ sơ, trường lạ là 400). Ràng
 * buộc theo giới tính (`pregnant` với hồ sơ nam) cần đọc `profiles.sex` nên `AgentProfileService` kiểm sau.
 */
export class AgentProfileBodyPipe implements PipeTransform<unknown, PutAgentProfileRequest> {
  transform(value: unknown): PutAgentProfileRequest {
    const result = PutAgentProfileRequestSchema.safeParse(value);
    if (result.success) return result.data;
    throw agentProfileValidationException(result.error.issues, value);
  }
}
