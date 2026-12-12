import {
  AUTH_ERROR_MESSAGES,
  AUTH_ERROR_STATUS,
  AuthApiErrorSchema,
  accountLockedMessage,
  invalidCredentialsMessage,
  type AuthApiError,
  type AuthErrorCode,
  type AuthErrorDetails,
} from "@kinetiq/contracts";
import { APIError } from "better-auth/api";

/** Tên trạng thái HTTP mà `APIError` của Better Auth nhận, theo mã HTTP của hợp đồng. */
const STATUS_NAME = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  410: "GONE",
  423: "LOCKED",
} as const;

function authBody(code: AuthErrorCode, message?: string, details?: AuthErrorDetails): AuthApiError {
  return { error: { code, message: message ?? AUTH_ERROR_MESSAGES[code], ...(details ? { details } : {}) } };
}

/** Ném từ hook của Better Auth: thân lỗi giữ nguyên khuôn `AuthApiErrorSchema`. */
export function authApiError(
  code: AuthErrorCode,
  options: { message?: string; details?: AuthErrorDetails; headers?: Record<string, string> } = {},
): APIError {
  const status = AUTH_ERROR_STATUS[code] as keyof typeof STATUS_NAME;
  return new APIError(STATUS_NAME[status], authBody(code, options.message, options.details), options.headers);
}

export function invalidCredentialsError(attemptsRemaining?: number): APIError {
  return authApiError("INVALID_CREDENTIALS", {
    message: invalidCredentialsMessage(attemptsRemaining),
    ...(attemptsRemaining !== undefined ? { details: { attemptsRemaining } } : {}),
  });
}

/** `423 ACCOUNT_LOCKED`, kèm `details.retryAfterSeconds` và header `Retry-After` cùng giá trị. */
export function accountLockedError(retryAfterSeconds: number): APIError {
  return authApiError("ACCOUNT_LOCKED", {
    message: accountLockedMessage(retryAfterSeconds),
    details: { retryAfterSeconds },
    headers: { "Retry-After": String(retryAfterSeconds) },
  });
}

/**
 * Lỗi còn lại của `/sign-in/email` chưa theo hợp đồng (JSON hỏng, sai origin, thiếu trường, bị cấm…)
 * vì chúng xảy ra trước hook của Better Auth. Ánh xạ: 400/401 thành `INVALID_CREDENTIALS` (không lộ
 * điều gì về email), 403 thành `FORBIDDEN`. Thân đã đúng khuôn thì chỉ sửa mã HTTP cho khớp
 * `AUTH_ERROR_STATUS` (lỗi ném từ hook `after` giữ mã HTTP của lỗi gốc, ví dụ 401 thay vì 423).
 * Trả `undefined` khi không cần đổi gì, hoặc với mã khác (429, 5xx) để giữ nguyên phản hồi gốc.
 */
export function normalizeSignInErrorBody(status: number, body: unknown): { status: number; body: AuthApiError } | undefined {
  const parsed = AuthApiErrorSchema.safeParse(body);
  if (parsed.success) {
    const expected = AUTH_ERROR_STATUS[parsed.data.error.code];
    return expected === status ? undefined : { status: expected, body: parsed.data };
  }
  if (status === 400 || status === 401) {
    return { status: 401, body: authBody("INVALID_CREDENTIALS", invalidCredentialsMessage()) };
  }
  if (status === 403) return { status: 403, body: authBody("FORBIDDEN") };
  return undefined;
}
