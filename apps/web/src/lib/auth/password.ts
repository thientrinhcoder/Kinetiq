import type { ChangePasswordRequest } from "@kinetiq/contracts";
import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { authRequest, type AuthFetch } from "./http";
import { createMockPasswordService, type MockPasswordService } from "./mock";
import type { ChangePasswordResult } from "./types";

/** Độ trễ giả lập ở chế độ mock để thấy trạng thái đang gửi. */
const MOCK_DELAY_MS = 400;

/**
 * Đổi mật khẩu của chính mình qua `POST /api/me/password` (thành công là 204). Máy chủ thu hồi mọi
 * phiên khác, giữ phiên này và tắt `mustChangePassword`; người gọi nên đọc lại phiên sau đó.
 * Mật khẩu mới trùng mật khẩu hiện tại bị chặn ngay, không gửi đi.
 */
export async function requestPasswordChange(
  { currentPassword, newPassword }: ChangePasswordRequest,
  fetchImpl?: AuthFetch,
): Promise<ChangePasswordResult> {
  if (newPassword === currentPassword) return { kind: "same-password" };
  const response = await authRequest("POST", "/api/me/password", {
    body: { currentPassword, newPassword },
    context: "session",
    fetch: fetchImpl,
  });
  return response.ok ? { kind: "changed" } : response.failure;
}

let mockService: MockPasswordService | undefined;

/** Dịch vụ mật khẩu giả dùng chung cho `password.ts` và `admin.ts` ở chế độ mock. */
export function getMockPasswordService(): MockPasswordService {
  mockService ??= createMockPasswordService({ delayMs: MOCK_DELAY_MS });
  return mockService;
}

/** Điểm vào của giao diện: `mock` dùng tài khoản giả, `api` gọi máy chủ. */
export function changePassword(request: ChangePasswordRequest): Promise<ChangePasswordResult> {
  if (DATA_SOURCE_KIND !== "mock") return requestPasswordChange(request);
  if (request.newPassword === request.currentPassword) return Promise.resolve({ kind: "same-password" });
  return getMockPasswordService().changePassword(request);
}

/** Kết quả đổi mật khẩu thất bại, đã quy về thứ giao diện cần thể hiện. */
export type ChangePasswordFailureKind =
  | "wrong-current-password"
  | "weak-password"
  | "same-password"
  | "offline"
  | "unavailable"
  /** Phiên đã hết hoặc bị thu hồi: đọc lại phiên để `AuthGate` đưa về màn đăng nhập. */
  | "session-ended";

export function changePasswordFailureKind(
  result: Exclude<ChangePasswordResult, { kind: "changed" }>,
): ChangePasswordFailureKind {
  if (result.kind !== "rejected") return result.kind;
  switch (result.error.error.code) {
    case "WRONG_CURRENT_PASSWORD":
      return "wrong-current-password";
    case "WEAK_PASSWORD":
      return "weak-password";
    case "UNAUTHENTICATED":
      return "session-ended";
    default:
      return "unavailable";
  }
}
