import { HttpException } from "@nestjs/common";
import {
  AUTH_ERROR_MESSAGES,
  AUTH_ERROR_STATUS,
  type AuthApiError,
  type AuthErrorCode,
  type AuthErrorDetails,
} from "@kinetiq/contracts";

/** Lỗi đăng nhập/phân quyền theo `AuthApiErrorSchema`; mã HTTP và lời mặc định lấy từ hợp đồng. */
export class AuthApiException extends HttpException {
  constructor(code: AuthErrorCode, options: { message?: string; details?: AuthErrorDetails } = {}) {
    const body: AuthApiError = {
      error: {
        code,
        message: options.message ?? AUTH_ERROR_MESSAGES[code],
        ...(options.details ? { details: options.details } : {}),
      },
    };
    super(body, AUTH_ERROR_STATUS[code]);
  }
}
