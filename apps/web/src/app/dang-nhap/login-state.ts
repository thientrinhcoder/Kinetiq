import type { LoginFormState } from "@/components/auth/login-form";
import type { PasskeySignInResult } from "@/lib/auth/passkey";
import type { AuthFailure } from "@/lib/auth/types";

/** Lỗi đăng nhập đã chuẩn hoá → trạng thái của `LoginForm`. */
export function loginStateForFailure(failure: AuthFailure): LoginFormState {
  if (failure.kind === "offline") return { kind: "offline" };
  if (failure.kind === "unavailable") return { kind: "unavailable" };
  const { code, details } = failure.error.error;
  switch (code) {
    case "INVALID_CREDENTIALS":
      return details?.attemptsRemaining === undefined
        ? { kind: "invalid-credentials" }
        : { kind: "invalid-credentials", attemptsLeft: details.attemptsRemaining };
    case "ACCOUNT_LOCKED":
      // `toAuthFailure` bảo đảm ACCOUNT_LOCKED luôn có retryAfterSeconds.
      return { kind: "locked", retryAfterSeconds: details?.retryAfterSeconds ?? 0 };
    default:
      return { kind: "unavailable" };
  }
}

/**
 * Kết quả passkey chưa đăng nhập được → trạng thái của `LoginForm`. Passkey không có lỗi sai
 * mật khẩu hay khoá (khoá chỉ chặn mật khẩu), nên lỗi xác minh từ máy chủ là `unavailable`.
 */
export function loginStateForPasskey(
  result: Exclude<PasskeySignInResult, { kind: "signed-in" } | { kind: "aborted" }>,
): LoginFormState {
  switch (result.kind) {
    case "cancelled":
      return { kind: "passkey-cancelled" };
    case "unsupported":
      return { kind: "passkey-unsupported" };
    case "offline":
      return { kind: "offline" };
    default:
      return { kind: "unavailable" };
  }
}
