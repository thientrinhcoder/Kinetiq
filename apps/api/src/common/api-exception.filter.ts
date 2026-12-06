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
  type ApiError,
  type AuthApiError,
  type ErrorCode,
} from "@kinetiq/contracts";
import type { Response } from "express";

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.UNAUTHORIZED]: "UNAUTHORIZED",
  [HttpStatus.FORBIDDEN]: "FORBIDDEN",
  [HttpStatus.NOT_FOUND]: "NOT_FOUND",
  [HttpStatus.TOO_MANY_REQUESTS]: "RATE_LIMITED",
};

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  VALIDATION_FAILED: "Dữ liệu gửi lên không hợp lệ.",
  UNAUTHORIZED: "Bạn cần đăng nhập để tiếp tục.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  NOT_FOUND: "Không tìm thấy tài nguyên yêu cầu.",
  RATE_LIMITED: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.",
  INTERNAL: "Hệ thống đang gặp sự cố, vui lòng thử lại sau.",
};

/** Lỗi do body-parser của Express ném ra (JSON hỏng, body quá lớn…). */
function clientErrorStatus(exception: unknown): number | undefined {
  if (typeof exception !== "object" || exception === null) return undefined;
  const status = (exception as { status?: unknown }).status;
  return typeof status === "number" && status >= 400 && status < 500 ? status : undefined;
}

function toApiError(exception: unknown): { status: number; body: ApiError | AuthApiError } {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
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
 * `ApiErrorSchema`, lỗi đăng nhập/phân quyền theo `AuthApiErrorSchema`.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body } = toApiError(exception);
    if (status >= 500) this.logger.error(exception);
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }
}
