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

describe("ForcePasswordChangeForm với ô mật khẩu tạm (requireCurrentPassword)", () => {
  describe("ca thường", () => {
    it.todo("bật requireCurrentPassword thì hiện ô 'Mật khẩu tạm' autocomplete='current-password' trước ô mật khẩu mới");
    it.todo("không bật thì không có ô mật khẩu tạm, onSubmit chỉ nhận { newPassword }");
    it.todo("đủ ba ô hợp lệ: gọi onSubmit({ currentPassword, newPassword })");
    it.todo("Return ở ô mật khẩu tạm chuyển sang ô mật khẩu mới, không gửi biểu mẫu");
  });
  describe("ca biên", () => {
    it.todo("ô mật khẩu tạm trống: lỗi 'Nhập mật khẩu tạm.', con trỏ về ô đó, không gọi onSubmit");
    it.todo("gõ lại vào ô mật khẩu tạm thì xoá lỗi của ô đó");
    it.todo("state same-password hiện 'Mật khẩu mới phải khác mật khẩu hiện tại.' dưới ô mật khẩu mới");
  });
  describe("ca lỗi", () => {
    it.todo("state wrong-current-password hiện 'Mật khẩu hiện tại không đúng.' dưới ô mật khẩu tạm, con trỏ về ô đó");
    it.todo("state unavailable hiện khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.', giữ giá trị đã gõ");
  });
});
