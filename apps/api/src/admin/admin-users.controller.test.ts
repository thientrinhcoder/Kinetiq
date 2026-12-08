import { describe, it } from "vitest";

describe("POST /api/admin/users/reset-password", () => {
  it.todo("Admin gửi { email: \"lan.tran@kinetiq.local\", temporaryPassword: \"MatKhauTam2026\" } thì 204");
  it.todo("sau khi đặt lại: phiên cũ của thành viên nhận 401, đăng nhập bằng mật khẩu tạm được 200 và mọi route trừ /api/me trả 403 PASSWORD_CHANGE_REQUIRED");
  it.todo("lỗi: member gọi thì 403 FORBIDDEN");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
  it.todo("lỗi: email không có tài khoản thì 404 MEMBER_NOT_FOUND \"Không tìm thấy thành viên có email này trong gia đình.\"");
  it.todo("lỗi: Admin đặt lại cho chính email của mình thì 400 CANNOT_RESET_OWN_PASSWORD");
  it.todo("lỗi: temporaryPassword yếu thì 400 WEAK_PASSWORD; email sai định dạng thì 400 VALIDATION_FAILED");
});
