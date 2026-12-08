import { describe, it } from "vitest";

describe("PasswordService.changeOwnPassword", () => {
  it.todo("mật khẩu hiện tại đúng thì lưu băm mới, mật khẩu cũ không đăng nhập được nữa");
  it.todo("thu hồi mọi phiên khác của người đó, giữ phiên hiện tại");
  it.todo("xoá mustChangePassword sau khi đổi mật khẩu tạm");
  it.todo("lỗi: mật khẩu hiện tại sai thì 400 WRONG_CURRENT_PASSWORD, không đổi gì");
  it.todo("lỗi: người chỉ có passkey (không có tài khoản credential) nhận 400 WRONG_CURRENT_PASSWORD");
  it.todo("lỗi: một bước trong giao dịch hỏng thì không bước nào được ghi");
});

describe("PasswordService.adminResetPassword", () => {
  it.todo("đặt mật khẩu tạm \"MatKhauTam2026\" cho lan.tran@kinetiq.local, bật mustChangePassword");
  it.todo("thu hồi mọi phiên của thành viên đó; phiên của Admin không bị ảnh hưởng");
  it.todo("mở khoá: đặt lại failed_login_count và locked_until của thành viên");
  it.todo("biên: email \" Lan.Tran@Kinetiq.Local \" tìm đúng thành viên");
  it.todo("biên: thành viên chỉ có passkey được tạo tài khoản credential mới");
  it.todo("lỗi: email không có tài khoản thì 404 MEMBER_NOT_FOUND");
  it.todo("lỗi: Admin đặt lại cho chính mình thì 400 CANNOT_RESET_OWN_PASSWORD");
});
