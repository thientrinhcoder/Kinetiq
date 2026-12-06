import { describe, it } from "vitest";

describe("ChangePasswordCard", () => {
  describe("ca thường", () => {
    it.todo("thẻ có h2 'Đổi mật khẩu', mô tả 'Đổi xong, các thiết bị khác sẽ phải đăng nhập lại.'");
    it.todo("ba ô: 'Mật khẩu hiện tại' (current-password), 'Mật khẩu mới' và 'Nhập lại mật khẩu mới' (new-password)");
    it.todo("Enter ở ô hiện tại chuyển sang ô mới; Enter ở ô mới chuyển sang ô nhập lại");
    it.todo("hợp lệ: gọi onSubmit({ currentPassword, newPassword })");
    it.todo("nút 'Đổi mật khẩu' là biến thể secondary vì /toi có nhiều khối");
  });
  describe("ca lỗi", () => {
    it.todo("mật khẩu hiện tại trống: 'Nhập mật khẩu hiện tại.'");
    it.todo("wrong-current-password: 'Mật khẩu hiện tại không đúng.' dưới ô hiện tại, con trỏ về ô đó");
    it.todo("weak-password: câu WEAK_PASSWORD dưới ô mật khẩu mới");
    it.todo("mismatch: 'Mật khẩu nhập lại chưa khớp.' dưới ô nhập lại");
    it.todo("offline: thông báo ngoại tuyến role='status', giữ giá trị đã gõ");
  });
  describe("thành công", () => {
    it.todo("success: thông báo 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.' role='status' có dấu tích");
    it.todo("success: xoá cả ba ô và chỉ báo độ mạnh trở về 0/3");
  });
  describe("trợ năng", () => {
    it.todo("submitting: nút 'Đang đổi mật khẩu…' aria-busy, chặn gửi lặp");
    it.todo("form aria-labelledby trỏ tới tiêu đề thẻ");
  });
});

describe("ChangePasswordCard: trạng thái thêm", () => {
  it.todo("state same-password hiện 'Mật khẩu mới phải khác mật khẩu hiện tại.' dưới ô mật khẩu mới, con trỏ về ô đó");
  it.todo("state unavailable hiện khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.', ba ô giữ nguyên");
  it.todo("từ unavailable gửi lại thành công thì khối đỏ biến mất, hiện khối xanh thành công");
});
