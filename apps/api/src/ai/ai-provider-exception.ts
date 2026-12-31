import { HttpStatus } from "@nestjs/common";
import type { AiProviderError } from "@kinetiq/agent";
import type { AiProvider } from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";

const VENDOR: Record<AiProvider, string> = { anthropic: "Anthropic", openai: "OpenAI", google: "Google", openrouter: "OpenRouter" };

type ProviderErrorCode = AiProviderError["code"];

// Không dùng 401 hay 403: app hiểu hai mã đó là phiên đăng nhập của Kinetiq có vấn đề.
const STATUS: Record<ProviderErrorCode, HttpStatus> = {
  AI_KEY_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  AI_KEY_NO_CREDIT: HttpStatus.UNPROCESSABLE_ENTITY,
  AI_MODEL_NOT_FOUND: HttpStatus.UNPROCESSABLE_ENTITY,
  AI_REFUSED: HttpStatus.UNPROCESSABLE_ENTITY,
  AI_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  AI_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
};

const MESSAGE: Record<ProviderErrorCode, (vendor: string) => string> = {
  AI_KEY_INVALID: (v) => `${v} không nhận khoá này. Hãy kiểm tra lại khoá.`,
  AI_KEY_NO_CREDIT: (v) => `Tài khoản ${v} chưa có tiền hoặc hết hạn mức.`,
  AI_MODEL_NOT_FOUND: () => "Khoá này không dùng được mô hình đã chọn. Hãy chọn mô hình khác.",
  AI_REFUSED: () => "Mô hình từ chối yêu cầu này.",
  AI_RATE_LIMITED: (v) => `${v} đang giới hạn tốc độ. Hãy thử lại sau khoảng một phút.`,
  AI_UNAVAILABLE: (v) => `${v} chưa phản hồi. Hãy thử lại sau ít phút.`,
};

/** Lỗi HTTP dựng từ mã lỗi, không mang theo chữ nào của hãng AI (thông báo của hãng có thể lặp lại khoá). */
export function aiProviderException(code: ProviderErrorCode, provider: AiProvider): ApiException {
  return new ApiException(STATUS[code], code, MESSAGE[code](VENDOR[provider]));
}
