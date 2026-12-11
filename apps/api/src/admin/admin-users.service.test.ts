import { describe, it } from "vitest";

describe("AdminUsersService.listMembers", () => {
  it.todo("trả mọi tài khoản, Admin trước rồi theo createdAt tăng dần");
  it.todo("biên: hai thành viên cùng createdAt xếp theo id để thứ tự ổn định");
  it.todo("createdAt đổi sang chuỗi ISO 8601, ví dụ \"2026-12-07T01:30:00.000Z\"");
});

describe("AdminUsersService.createMember", () => {
  it.todo("tạo \"Trần Thị Lan\" lan.tran@kinetiq.local qua auth.api.createUser không có password: role member, không có tài khoản credential");
  it.todo("phát link mời đầu tiên: một dòng member_invite chỉ chứa SHA-256 của mã, createdBy là Admin, hạn 24 giờ");
  it.todo("trả { user, invite } với user đọc lại từ database (inviteExpiresAt bằng invite.expiresAt)");
  it.todo("lỗi: email đã có tài khoản thì 409 EMAIL_TAKEN, không gọi auth.api.createUser");
  it.todo("lỗi: hai request cùng email chạy song song, request chậm hơn nhận 409 EMAIL_TAKEN (USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL hoặc vi phạm unique 23505)");
  it.todo("lỗi: lỗi khác của auth.api.createUser được ném tiếp thành 500 INTERNAL, không bị đổi thành EMAIL_TAKEN");
});

describe("AdminUsersService.issueMemberInvite", () => {
  it.todo("thu hồi link cũ còn chờ (revoked_at), thêm link mới, xoá mọi phiên và tài khoản credential, đặt mustChangePassword false trong một giao dịch");
  it.todo("passkey của thành viên giữ nguyên");
  it.todo("lỗi: mã không tồn tại thì 404 MEMBER_NOT_FOUND; mã của Admin thì 400 CANNOT_INVITE_ADMIN");
  it.todo("lỗi: một bước trong giao dịch hỏng thì link cũ vẫn còn hiệu lực và phiên không bị xoá");
});
