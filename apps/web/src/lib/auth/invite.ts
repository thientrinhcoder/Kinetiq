import { AcceptInviteResponseSchema, AUTH_ERROR_MESSAGES, InviteTokenSchema } from "@kinetiq/contracts";
import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { authRequest, type AuthFetch } from "./http";
import { getMockMemberService } from "./members";
import type { AcceptInviteResult } from "./types";

/*
 * Link mời `https://<máy chủ>/moi#<mã>` (docs/auth-account-rules.md, quy tắc 8). Mã nằm sau `#` nên
 * không tới máy chủ khi trình xem trước link của ứng dụng chat mở trang; chỉ JavaScript của trang gửi
 * mã đi, một lần, qua `POST /api/auth/invite/accept`.
 */

/** Mã mời trong phần `#` của địa chỉ (có hoặc không dấu `#`); `null` khi không có gì. */
export function readInviteToken(hash: string): string | null {
  const token = hash.startsWith("#") ? hash.slice(1) : hash;
  return token === "" ? null : token;
}

/**
 * Xoá phần `#<mã>` khỏi địa chỉ ngay khi đọc xong, để mã không nằm lại trong lịch sử, thanh địa chỉ
 * hay ảnh chụp màn hình. `replaceState` không tải lại trang và không thêm mục lịch sử.
 */
export function clearInviteHash(): void {
  if (typeof window === "undefined" || window.location.hash === "") return;
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
}

const INVITE_INVALID: AcceptInviteResult = {
  kind: "rejected",
  error: { error: { code: "INVITE_INVALID", message: AUTH_ERROR_MESSAGES.INVITE_INVALID } },
};

/**
 * `POST /api/auth/invite/accept { token }`. Thành công thì máy chủ đặt cookie phiên; người gọi đọc lại
 * `GET /api/me` để biết bước kế. Mã sai định dạng chắc chắn không dùng được nên trả `INVITE_INVALID`
 * ngay, không gửi đi.
 */
export async function requestAcceptInvite(token: string, fetchImpl?: AuthFetch): Promise<AcceptInviteResult> {
  if (!InviteTokenSchema.safeParse(token).success) return INVITE_INVALID;
  const response = await authRequest("POST", "/api/auth/invite/accept", {
    body: { token },
    context: "session",
    fetch: fetchImpl,
  });
  if (!response.ok) return response.failure;
  const parsed = AcceptInviteResponseSchema.safeParse(response.body);
  return parsed.success ? { kind: "accepted", user: parsed.data.user } : { kind: "unavailable", status: response.status };
}

/** Điểm vào của giao diện: `mock` dùng link mời giả, `api` gọi máy chủ. */
export function acceptInvite(token: string): Promise<AcceptInviteResult> {
  if (DATA_SOURCE_KIND !== "mock") return requestAcceptInvite(token);
  if (!InviteTokenSchema.safeParse(token).success) return Promise.resolve(INVITE_INVALID);
  return getMockMemberService().acceptInvite(token);
}
