import { describe, it } from "vitest";

describe("AdminResetPasswordCard", () => {
  describe("ca thường", () => {
    it.todo("h2 'Đặt lại mật khẩu cho thành viên' và mô tả về đổi mật khẩu ở lần đăng nhập kế");
    it.todo("ô 'Email thành viên' type='email' autocomplete='off'; ô 'Mật khẩu tạm' autocomplete='off' có nút hiện/ẩn");
    it.todo("chỉ báo độ mạnh áp quy tắc 4 cho mật khẩu tạm");
    it.todo("hợp lệ: gọi onSubmit({ email: 'lan.nguyen@gmail.com', temporaryPassword }) với email đã bỏ khoảng trắng");
  });
  describe("ca lỗi", () => {
    it.todo("email trống: 'Nhập email của thành viên.'");
    it.todo("mật khẩu tạm trống: 'Nhập mật khẩu tạm.'; chưa đạt quy tắc: câu WEAK_PASSWORD");
    it.todo("member-not-found: 'Không tìm thấy thành viên có email này trong gia đình.' dưới ô email");
    it.todo("weak-password từ máy chủ: câu WEAK_PASSWORD dưới ô mật khẩu tạm");
    it.todo("forbidden: 'Bạn không có quyền thực hiện thao tác này.' role='alert'");
    it.todo("offline: thông báo ngoại tuyến");
  });
  describe("thành công", () => {
    it.todo("success: 'Đã đặt mật khẩu tạm cho lan.nguyen@gmail.com.' kèm nhắc báo trực tiếp, xoá hai ô");
    it.todo("email dài xuống dòng (wrap-anywhere, chỉ ngắt giữa chữ khi không vừa dòng), không cuộn ngang");
  });
  describe("trợ năng", () => {
    it.todo("submitting: nút 'Đang đặt mật khẩu tạm…' aria-busy, chặn gửi lặp");
    it.todo("ô mật khẩu tạm nối aria-describedby tới lỗi rồi chỉ báo độ mạnh");
  });
});

describe("AdminResetPasswordCard: trạng thái thêm", () => {
  it.todo("state cannot-reset-own-password hiện 'Bạn không thể tự đặt lại mật khẩu của mình ở đây. Hãy dùng mục Đổi mật khẩu.' dưới ô email");
  it.todo("cannot-reset-own-password đưa con trỏ về ô email, trừ lần dựng đầu");
  it.todo("gõ lại email thì xoá lỗi cannot-reset-own-password");
  it.todo("state unavailable hiện khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.', giữ email và mật khẩu tạm");
});
