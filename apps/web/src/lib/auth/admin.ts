import { AdminResetPasswordRequestSchema, AUTH_ERROR_MESSAGES, type AdminResetPasswordRequest } from "@kinetiq/contracts";
import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { authRequest, type AuthFetch } from "./http";
import { getMockPasswordService } from "./password";
import type { AdminResetPasswordResult } from "./types";

/**
 * Email không đúng định dạng thì chắc chắn không có thành viên nào: trả `MEMBER_NOT_FOUND` ngay,
 * vì máy chủ trả lỗi kiểm dữ liệu chung (`VALIDATION_FAILED`) mà giao diện không có chỗ hiện riêng.
 */
function invalidEmail(email: string): boolean {
  return !AdminResetPasswordRequestSchema.shape.email.safeParse(email).success;
}

const MEMBER_NOT_FOUND: AdminResetPasswordResult = {
  kind: "rejected",
  error: { error: { code: "MEMBER_NOT_FOUND", message: AUTH_ERROR_MESSAGES.MEMBER_NOT_FOUND } },
};

/**
 * Admin đặt mật khẩu tạm cho thành viên qua `POST /api/admin/users/reset-password` (thành công là
 * 204). Thành viên phải đổi mật khẩu ở lần đăng nhập kế; mọi phiên của họ bị thu hồi.
 */
export async function requestAdminPasswordReset(
  { email, temporaryPassword }: AdminResetPasswordRequest,
  fetchImpl?: AuthFetch,
): Promise<AdminResetPasswordResult> {
  const trimmed = email.trim();
  if (invalidEmail(trimmed)) return MEMBER_NOT_FOUND;
  const response = await authRequest("POST", "/api/admin/users/reset-password", {
    body: { email: trimmed, temporaryPassword },
    context: "session",
    fetch: fetchImpl,
  });
  return response.ok ? { kind: "reset", email: trimmed } : response.failure;
}

/** Điểm vào của giao diện: `mock` dùng tài khoản giả, `api` gọi máy chủ. */
export function resetMemberPassword(request: AdminResetPasswordRequest): Promise<AdminResetPasswordResult> {
  if (DATA_SOURCE_KIND !== "mock") return requestAdminPasswordReset(request);
  const email = request.email.trim();
  if (invalidEmail(email)) return Promise.resolve(MEMBER_NOT_FOUND);
  return getMockPasswordService().resetMemberPassword({ ...request, email });
}

/** Kết quả Admin đặt lại mật khẩu thất bại, đã quy về thứ giao diện cần thể hiện. */
export type AdminResetFailureKind =
  | "member-not-found"
  | "cannot-reset-own-password"
  | "weak-password"
  | "forbidden"
  | "offline"
  | "unavailable"
  /** Phiên hết, bị thu hồi hoặc phải đổi mật khẩu trước: đọc lại phiên để `AuthGate` chuyển hướng. */
  | "session-ended";

export function adminResetFailureKind(
  result: Exclude<AdminResetPasswordResult, { kind: "reset" }>,
): AdminResetFailureKind {
  if (result.kind !== "rejected") return result.kind;
  switch (result.error.error.code) {
    case "MEMBER_NOT_FOUND":
      return "member-not-found";
    case "CANNOT_RESET_OWN_PASSWORD":
      return "cannot-reset-own-password";
    case "WEAK_PASSWORD":
      return "weak-password";
    case "FORBIDDEN":
      return "forbidden";
    case "UNAUTHENTICATED":
    case "PASSWORD_CHANGE_REQUIRED":
      return "session-ended";
    default:
      return "unavailable";
  }
}
