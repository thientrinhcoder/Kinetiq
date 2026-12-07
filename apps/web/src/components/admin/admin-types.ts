/*
 * Kiểu cục bộ khớp hợp đồng `packages/contracts/src/admin.ts` (plan F1.3). Thành phần trình bày
 * chỉ cần các trường này; luồng FE có thể thay bằng kiểu suy ra từ schema khi hợp đồng đã merge.
 */

export type MemberRole = "admin" | "member";

/** Một tài khoản trong gia đình, như `GET /api/admin/users` trả về. */
export type MemberSummary = {
  id: string;
  email: string;
  name: string;
  role: MemberRole;
  /** `true` khi người đó còn dùng mật khẩu tạm và phải đổi ở lần đăng nhập kế. */
  mustChangePassword: boolean;
  /** ISO 8601, ví dụ `2026-12-07T08:15:00.000Z`. */
  createdAt: string;
};

/** Thân `POST /api/admin/users`. Không có `role`: mọi tài khoản mới là Thành viên. */
export type CreateMemberValues = { name: string; email: string; temporaryPassword: string };
