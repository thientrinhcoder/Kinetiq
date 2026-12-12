import type { AuthApiError, CreateMemberRequest, MemberInvite, MemberSummary, SessionUser } from "@kinetiq/contracts";

/** Lỗi đăng nhập đã chuẩn hoá. Màn hình chỉ xử lý ba loại này, không đọc phản hồi thô. */
export type AuthFailure =
  /** Máy chủ từ chối với mã của hợp đồng (`INVALID_CREDENTIALS`, `ACCOUNT_LOCKED`…). */
  | { kind: "rejected"; error: AuthApiError }
  /** Không tới được máy chủ: mất mạng hoặc fetch thất bại. */
  | { kind: "offline" }
  /** Máy chủ lỗi hoặc trả hình dạng không nhận ra (5xx, 429, mã lạ). */
  | { kind: "unavailable"; status?: number };

export type SignInResult = { kind: "signed-in"; user: SessionUser } | AuthFailure;

export type SessionResult =
  | { kind: "authenticated"; user: SessionUser }
  | { kind: "anonymous" }
  | Exclude<AuthFailure, { kind: "rejected" }>;

export type SignOutResult = { kind: "signed-out" } | Exclude<AuthFailure, { kind: "rejected" }>;

export interface EmailCredentials {
  email: string;
  password: string;
}

/** Cùng một giao diện cho API thật và phiên giả; chọn theo `NEXT_PUBLIC_KINETIQ_DATA_SOURCE`. */
export interface AuthClient {
  getSession(): Promise<SessionResult>;
  signIn(credentials: EmailCredentials): Promise<SignInResult>;
  signOut(): Promise<SignOutResult>;
}

/**
 * Kết quả đổi mật khẩu của chính mình (`POST /api/me/password`). `same-password`: mật khẩu mới trùng
 * mật khẩu hiện tại, bị chặn ngay ở giao diện vì máy chủ trả lỗi kiểm dữ liệu chung cho ca này.
 */
export type ChangePasswordResult = { kind: "changed" } | { kind: "same-password" } | AuthFailure;

/** Danh sách tài khoản trong gia đình (`GET /api/admin/users`). */
export type ListMembersResult = { kind: "listed"; users: MemberSummary[] } | AuthFailure;

/** Lời lỗi theo ô của `400 VALIDATION_FAILED`, lấy từ `details[].path`. */
export type CreateMemberFieldErrors = Partial<Record<keyof CreateMemberRequest, string>>;

/**
 * Kết quả Admin thêm thành viên (`POST /api/admin/users`). `validation-failed`: `400 VALIDATION_FAILED`
 * (mã chung, không thuộc hợp đồng auth), `fields` rỗng khi máy chủ không chỉ ra ô nào.
 */
export type CreateMemberResult =
  | { kind: "created"; user: MemberSummary; invite: MemberInvite }
  | { kind: "validation-failed"; fields: CreateMemberFieldErrors }
  | AuthFailure;

/** Kết quả Admin tạo link mời mới cho thành viên (`POST /api/admin/users/{id}/invite`). */
export type IssueInviteResult = { kind: "issued"; user: MemberSummary; invite: MemberInvite } | AuthFailure;

/**
 * Kết quả mở link mời (`POST /api/auth/invite/accept`). Thành công thì máy chủ đã đặt cookie phiên;
 * `INVITE_INVALID` (mã sai, hết hạn, đã dùng, đã bị thay) đến dưới dạng `rejected`.
 */
export type AcceptInviteResult = { kind: "accepted"; user: { id: string; name: string } } | AuthFailure;
