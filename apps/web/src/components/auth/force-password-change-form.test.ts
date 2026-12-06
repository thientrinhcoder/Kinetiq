import { describe, it } from "vitest";

describe("ForcePasswordChangeForm", () => {
  describe("ca thường", () => {
    it.todo("h1 'Đặt mật khẩu mới' và câu 'Bạn cần đặt mật khẩu mới trước khi tiếp tục.'");
    it.todo("có email thì hiện 'Tài khoản: lan.nguyen@gmail.com' và ô username ẩn cho Keychain");
    it.todo("hai ô dùng autocomplete='new-password'; ô đầu enterKeyHint='next', ô nhập lại 'done'");
    it.todo("chỉ báo độ mạnh cập nhật theo từng phím ở ô mật khẩu mới");
    it.todo("mật khẩu đạt quy tắc và khớp: gọi onSubmit({ newPassword })");
    it.todo("có onSignOut thì hiện nút ghost 'Đăng xuất'; không có thì ẩn");
  });
  describe("ca lỗi", () => {
    it.todo("mật khẩu 'matkhau12' (9 ký tự): lỗi 'Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số.' không gọi onSubmit");
    it.todo("nhập lại khác: lỗi 'Mật khẩu nhập lại chưa khớp.' dưới ô nhập lại, con trỏ về ô đó");
    it.todo("state weak-password (WEAK_PASSWORD từ máy chủ) hiện cùng câu lỗi dưới ô mật khẩu mới");
    it.todo("state mismatch vẽ sẵn lỗi nhập lại chưa khớp");
    it.todo("offline: thông báo ngoại tuyến, biểu mẫu giữ nguyên giá trị đã gõ");
  });
  describe("trạng thái và trợ năng", () => {
    it.todo("submitting: nút 'Đang lưu…' aria-busy, chặn gửi lặp, nút Đăng xuất vô hiệu");
    it.todo("ô mật khẩu mới nối aria-describedby tới lỗi (nếu có) rồi tới chỉ báo độ mạnh");
    it.todo("lỗi từ máy chủ đưa con trỏ tới ô liên quan, trừ lần dựng đầu");
  });
});
