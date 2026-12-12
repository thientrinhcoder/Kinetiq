import { describe, it } from "vitest";

describe("PasswordService.changeOwnPassword", () => {
  it.todo("mật khẩu hiện tại đúng thì lưu băm mới, mật khẩu cũ không đăng nhập được nữa");
  it.todo("thu hồi mọi phiên khác của người đó, giữ phiên hiện tại");
  it.todo("xoá mustChangePassword sau khi đổi mật khẩu tạm");
  it.todo("lỗi: mật khẩu hiện tại sai thì 400 WRONG_CURRENT_PASSWORD, không đổi gì");
  it.todo("lỗi: người chỉ có passkey (không có tài khoản credential) nhận 400 WRONG_CURRENT_PASSWORD");
  it.todo("lỗi: một bước trong giao dịch hỏng thì không bước nào được ghi");
});
