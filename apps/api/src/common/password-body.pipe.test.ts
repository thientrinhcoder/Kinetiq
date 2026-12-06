import { describe, it } from "vitest";

describe("PasswordBodyPipe", () => {
  it.todo("thân hợp lệ trả giá trị đã parse");
  it.todo("lỗi: mật khẩu mới \"matkhau12\" (9 ký tự) thì 400 WEAK_PASSWORD theo AuthApiErrorSchema");
  it.todo("lỗi: mật khẩu mới chỉ có chữ hoặc chỉ có số thì 400 WEAK_PASSWORD");
  it.todo("lỗi: thiếu currentPassword thì 400 VALIDATION_FAILED kèm details path currentPassword");
  it.todo("lỗi: mật khẩu mới trùng mật khẩu hiện tại thì 400 VALIDATION_FAILED, path newPassword");
  it.todo("biên: thân không phải đối tượng thì 400 VALIDATION_FAILED");
});
