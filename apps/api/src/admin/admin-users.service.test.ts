import { describe, it } from "vitest";

describe("AdminUsersService.listMembers", () => {
  it.todo("trả mọi tài khoản, Admin trước rồi theo createdAt tăng dần");
  it.todo("biên: hai thành viên cùng createdAt xếp theo id để thứ tự ổn định");
  it.todo("createdAt đổi sang chuỗi ISO 8601, ví dụ \"2026-12-07T01:30:00.000Z\"");
});

describe("AdminUsersService.createMember", () => {
  it.todo("tạo \"Trần Thị Lan\" lan.tran@kinetiq.local qua auth.api.createUser: role member, mật khẩu băm bằng cấu hình Better Auth, có tài khoản credential");
  it.todo("mustChangePassword true nằm trong cùng câu INSERT tạo người dùng, không có bước cập nhật riêng");
  it.todo("trả MemberSummary đọc lại từ database sau khi tạo");
  it.todo("lỗi: email đã có tài khoản thì 409 EMAIL_TAKEN, không gọi auth.api.createUser");
  it.todo("lỗi: hai request cùng email chạy song song, request chậm hơn nhận 409 EMAIL_TAKEN (USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL hoặc vi phạm unique 23505)");
  it.todo("lỗi: lỗi khác của auth.api.createUser được ném tiếp thành 500 INTERNAL, không bị đổi thành EMAIL_TAKEN");
});
