import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { ThrottlerException } from "@nestjs/throttler";
import {
  ApiErrorSchema,
  AuthApiErrorSchema,
  SyncCooldownErrorSchema,
  type ApiError,
  type AuthApiError,
  type ErrorCode,
  type SyncCooldownError,
} from "@kinetiq/contracts";
import type { Response } from "express";

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.UNAUTHORIZED]: "UNAUTHORIZED",
  [HttpStatus.FORBIDDEN]: "FORBIDDEN",
  [HttpStatus.NOT_FOUND]: "NOT_FOUND",
  [HttpStatus.CONFLICT]: "CONFLICT",
  [HttpStatus.TOO_MANY_REQUESTS]: "RATE_LIMITED",
};

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  VALIDATION_FAILED: "Dữ liệu gửi lên không hợp lệ.",
  UNAUTHORIZED: "Bạn cần đăng nhập để tiếp tục.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  NOT_FOUND: "Không tìm thấy tài nguyên yêu cầu.",
  RATE_LIMITED: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.",
  SOURCE_NOT_CONNECTED: "Bạn chưa kết nối nguồn dữ liệu.",
  CONFLICT: "Thao tác không thực hiện được với trạng thái hiện tại của dữ liệu.",
  SERVICE_UNAVAILABLE: "Hệ thống tạm chưa sẵn sàng, vui lòng thử lại sau ít phút.",
  FEATURE_DISABLED: "Tính năng này chưa được bật trên Kinetiq này.",
  INTERNAL: "Hệ thống đang gặp sự cố, vui lòng thử lại sau.",
  AI_CONSENT_REQUIRED: "Bạn cần cho phép dùng AI trước.",
  AI_NOT_CONFIGURED: "Chưa có khoá AI nào để dùng.",
  AI_QUOTA_EXCEEDED: "Bạn đã dùng hết lượt AI hôm nay.",
  AI_BUSY: "Trợ lý đang trả lời câu trước, vui lòng đợi.",
  AI_KEY_INVALID: "Hãng AI không nhận khoá này.",
  AI_KEY_NO_CREDIT: "Tài khoản ở hãng AI hết tiền hoặc chạm hạn mức.",
  AI_MODEL_NOT_FOUND: "Khoá này không dùng được mô hình đã chọn.",
  AI_RATE_LIMITED: "Hãng AI đang giới hạn tốc độ, vui lòng thử lại sau khoảng một phút.",
  AI_REFUSED: "Mô hình từ chối trả lời câu này.",
  AI_UNAVAILABLE: "Hãng AI chưa phản hồi, vui lòng thử lại sau ít phút.",
};

/**
 * Tên lỗi và mã SQL, không có thông điệp hay stack: thông điệp của lỗi truy vấn chép cả tham số, tức câu hỏi, mục tiêu
 * hay số đo của người dùng.
 */
export function describeError(exception: unknown): string {
  if (!(exception instanceof Error)) return `lỗi không rõ (${typeof exception})`;
  let state: string | null = null;
  for (let error: unknown = exception, depth = 0; error instanceof Error && depth < 5; error = error.cause, depth += 1) {
    const { code } = error as { code?: unknown };
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) state = code;
  }
  return state === null ? exception.name : `${exception.name} (SQLSTATE ${state})`;
}

/** Lỗi do body-parser của Express ném ra (JSON hỏng, body quá lớn…). */
function clientErrorStatus(exception: unknown): number | undefined {
  if (typeof exception !== "object" || exception === null) return undefined;
  const status = (exception as { status?: unknown }).status;
  return typeof status === "number" && status >= 400 && status < 500 ? status : undefined;
}

interface ErrorReply {
  status: number;
  body: ApiError | AuthApiError | SyncCooldownError;
  /** Giây cho header `Retry-After` (429 giãn cách đồng bộ). */
  retryAfterSec?: number;
}

function toApiError(exception: unknown): ErrorReply {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    // Kiểm trước ApiErrorSchema: schema chung bỏ trường lạ nên sẽ làm rơi retryAfterSec, nextAllowedAt.
    const cooldown = SyncCooldownErrorSchema.safeParse(response);
    if (cooldown.success) return { status, body: cooldown.data, retryAfterSec: cooldown.data.error.retryAfterSec };
    const parsed = ApiErrorSchema.safeParse(response);
    if (parsed.success) return { status, body: parsed.data };
    const parsedAuth = AuthApiErrorSchema.safeParse(response);
    if (parsedAuth.success) return { status, body: parsedAuth.data };
    const code =
      exception instanceof ThrottlerException
        ? "RATE_LIMITED"
        : (CODE_BY_STATUS[status] ?? (status < 500 ? "VALIDATION_FAILED" : "INTERNAL"));
    return { status, body: { error: { code, message: DEFAULT_MESSAGE[code] } } };
  }
  const status = clientErrorStatus(exception);
  if (status !== undefined) {
    return { status, body: { error: { code: "VALIDATION_FAILED", message: DEFAULT_MESSAGE.VALIDATION_FAILED } } };
  }
  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    body: { error: { code: "INTERNAL", message: DEFAULT_MESSAGE.INTERNAL } },
  };
}

/**
 * Chuẩn hoá mọi lỗi về hợp đồng `{ error: { code, message, details? } }`: lỗi chung theo
 * `ApiErrorSchema`, lỗi đăng nhập/phân quyền theo `AuthApiErrorSchema`, 429 giãn cách đồng bộ theo
 * `SyncCooldownErrorSchema` kèm header `Retry-After`.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body, retryAfterSec } = toApiError(exception);
    if (status >= 500) this.logger.error(describeError(exception));
    const response = host.switchToHttp().getResponse<Response>();
    if (retryAfterSec !== undefined) response.setHeader("Retry-After", String(retryAfterSec));
    response.status(status).json(body);
  }
}
