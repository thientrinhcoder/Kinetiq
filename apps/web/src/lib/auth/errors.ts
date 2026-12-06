import {
  AUTH_ERROR_CODES,
  AuthApiErrorSchema,
  accountLockedMessage,
  invalidCredentialsMessage,
  AUTH_ERROR_MESSAGES,
  type AuthApiError,
  type AuthErrorCode,
} from "@kinetiq/contracts";
import type { AuthFailure } from "./types";

/** Thời gian khoá theo quy tắc 5, dùng khi máy chủ không nói còn bao lâu. */
export const DEFAULT_LOCK_SECONDS = 15 * 60;

/**
 * Kết quả thô của một lần gọi `/api/auth/*` hoặc `/api/me` khi không thành công.
 * `context` cho biết 401 không thân nghĩa là gì: sai thông tin đăng nhập, hay chưa có phiên.
 */
export type AuthErrorSource =
  | { kind: "network"; cause: unknown }
  | {
      kind: "http";
      status: number;
      body: unknown;
      /** Giá trị header `Retry-After` (hoặc `X-Retry-After` của Better Auth), nếu có. */
      retryAfter?: string | null;
      context: "sign-in" | "session";
    };

/** Mã lỗi Better Auth gốc tương đương `INVALID_CREDENTIALS`. */
const BETTER_AUTH_INVALID_CODES = new Set([
  "INVALID_EMAIL_OR_PASSWORD",
  "INVALID_EMAIL",
  "INVALID_PASSWORD",
  "USER_NOT_FOUND",
  "CREDENTIAL_ACCOUNT_NOT_FOUND",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInt(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return parsed > 0 ? parsed : undefined;
  }
  return undefined;
}

function nonNegativeInt(value: unknown): number | undefined {
  return value === 0 ? 0 : positiveInt(value);
}

function toContractCode(raw: unknown): AuthErrorCode | undefined {
  if (typeof raw !== "string") return undefined;
  if ((AUTH_ERROR_CODES as readonly string[]).includes(raw)) return raw as AuthErrorCode;
  if (BETTER_AUTH_INVALID_CODES.has(raw)) return "INVALID_CREDENTIALS";
  return undefined;
}

/** Lời hiển thị theo hợp đồng; không dùng `message` của máy chủ vì Better Auth trả tiếng Anh. */
function build(code: AuthErrorCode, details: { attemptsRemaining?: number; retryAfterSeconds?: number }): AuthApiError {
  if (code === "ACCOUNT_LOCKED") {
    const retryAfterSeconds = details.retryAfterSeconds ?? DEFAULT_LOCK_SECONDS;
    return { error: { code, message: accountLockedMessage(retryAfterSeconds), details: { retryAfterSeconds } } };
  }
  if (code === "INVALID_CREDENTIALS") {
    const { attemptsRemaining } = details;
    return {
      error: {
        code,
        message: invalidCredentialsMessage(attemptsRemaining),
        ...(attemptsRemaining === undefined ? {} : { details: { attemptsRemaining } }),
      },
    };
  }
  return { error: { code, message: AUTH_ERROR_MESSAGES[code] } };
}

/**
 * Điểm chuyển đổi DUY NHẤT từ phản hồi lỗi của máy chủ sang lỗi của hợp đồng. Hình dạng lỗi thật
 * của Better Auth chưa chốt, nên mọi suy luận về thân, mã HTTP và header đều nằm ở đây.
 *
 * Thứ tự: thân đúng `AuthApiError` → thân phẳng `{ code, attemptsRemaining?, retryAfterSeconds? }`
 * (mã hợp đồng hoặc mã Better Auth) → suy theo mã HTTP (423, 401). Còn lại là `unavailable`.
 */
export function toAuthFailure(source: AuthErrorSource): AuthFailure {
  if (source.kind === "network") return { kind: "offline" };

  const { status, body, context } = source;
  const headerSeconds = positiveInt(source.retryAfter);

  const parsed = AuthApiErrorSchema.safeParse(body);
  let code: AuthErrorCode | undefined;
  let attemptsRemaining: number | undefined;
  let retryAfterSeconds: number | undefined;

  if (parsed.success) {
    code = parsed.data.error.code;
    attemptsRemaining = parsed.data.error.details?.attemptsRemaining;
    retryAfterSeconds = parsed.data.error.details?.retryAfterSeconds;
  } else if (isRecord(body)) {
    // `{ error: { code, … } }` lệch schema (ví dụ ACCOUNT_LOCKED thiếu details) hoặc `{ code, … }` phẳng.
    const inner = isRecord(body.error) ? body.error : body;
    const details = isRecord(inner.details) ? inner.details : inner;
    code = toContractCode(inner.code);
    attemptsRemaining = nonNegativeInt(details.attemptsRemaining);
    retryAfterSeconds = positiveInt(details.retryAfterSeconds);
  }

  if (!code) {
    if (status === 423) code = "ACCOUNT_LOCKED";
    else if (status === 401) code = context === "sign-in" ? "INVALID_CREDENTIALS" : "UNAUTHENTICATED";
  }
  if (!code || status === 429 || status >= 500) return { kind: "unavailable", status };

  return { kind: "rejected", error: build(code, { attemptsRemaining, retryAfterSeconds: retryAfterSeconds ?? headerSeconds }) };
}
