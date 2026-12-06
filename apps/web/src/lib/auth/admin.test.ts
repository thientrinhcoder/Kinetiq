import { describe, it } from "vitest";

describe("requestAdminPasswordReset: POST /api/admin/users/reset-password", () => {
  describe("ca thường", () => {
    it.todo("gửi { email, temporaryPassword } dạng JSON kèm cookie; 204 thành { kind: 'reset', email }");
    it.todo("email có khoảng trắng hai đầu ' lan.tran@kinetiq.local ' được cắt trước khi gửi");
    it.todo("email viết hoa 'Lan.Tran@kinetiq.local' gửi nguyên, máy chủ tự so không phân biệt hoa thường");
  });
  describe("ca biên", () => {
    it.todo("email sai định dạng 'lan.tran@' trả MEMBER_NOT_FOUND ngay, không gọi fetch");
    it.todo("email rỗng sau khi cắt trả MEMBER_NOT_FOUND ngay, không gọi fetch");
  });
  describe("ca lỗi", () => {
    it.todo("404 MEMBER_NOT_FOUND thành rejected với lời 'Không tìm thấy thành viên có email này trong gia đình.'");
    it.todo("400 CANNOT_RESET_OWN_PASSWORD thành rejected với lời 'Bạn không thể tự đặt lại mật khẩu của mình ở đây. Hãy dùng mục Đổi mật khẩu.'");
    it.todo("400 WEAK_PASSWORD thành rejected WEAK_PASSWORD");
    it.todo("403 FORBIDDEN (member gọi) thành rejected FORBIDDEN");
    it.todo("401 không thân thành rejected UNAUTHENTICATED");
    it.todo("500 thành unavailable; fetch ném TypeError thành offline");
  });
});

describe("resetMemberPassword: chọn nguồn theo NEXT_PUBLIC_KINETIQ_DATA_SOURCE", () => {
  it.todo("chế độ api gọi requestAdminPasswordReset");
  it.todo("chế độ mock gọi dịch vụ mật khẩu giả với email đã cắt khoảng trắng");
  it.todo("chế độ mock với email sai định dạng trả MEMBER_NOT_FOUND");
});

describe("adminResetFailureKind", () => {
  it.todo("MEMBER_NOT_FOUND thành 'member-not-found'");
  it.todo("CANNOT_RESET_OWN_PASSWORD thành 'cannot-reset-own-password'");
  it.todo("WEAK_PASSWORD thành 'weak-password'");
  it.todo("FORBIDDEN thành 'forbidden'");
  it.todo("UNAUTHENTICATED và PASSWORD_CHANGE_REQUIRED thành 'session-ended'");
  it.todo("offline thành 'offline'; unavailable và mã lạ thành 'unavailable'");
});
