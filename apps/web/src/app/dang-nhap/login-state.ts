import type { LoginFormState } from "@/components/auth/login-form";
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
