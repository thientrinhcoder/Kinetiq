import { describe, it } from "vitest";

describe("PasswordSections trong /toi", () => {
  it.todo("admin thấy khối 'Đổi mật khẩu' với email của chính mình");
  it.todo("member không thấy khối 'Đổi mật khẩu' vì thành viên không có mật khẩu (chỉ đăng nhập bằng passkey)");
  it.todo("không còn khối 'Đặt lại mật khẩu cho thành viên' với bất kỳ vai trò nào; Admin giúp thành viên vào lại bằng 'Tạo link mới' ở /quan-tri");
  it.todo("chưa có phiên thì không vẽ khối nào");
  it.todo("khối nằm sau chỗ dành cho khối Passkey và trước nút 'Đăng xuất'");
});

describe("PasswordChangeSection: khối 'Đổi mật khẩu'", () => {
  describe("ca thường", () => {
    it.todo("đổi thành công: khối xanh 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.', ba ô được xoá");
    it.todo("đổi thành công, phiên hiện tại vẫn dùng được: tải lại '/toi' vẫn ở '/toi'");
    it.todo("đổi thành công, phiên trên trình duyệt khác bị đăng xuất ở lần gọi kế tiếp");
    it.todo("đổi thành công, mật khẩu cũ đăng nhập nhận 'Email hoặc mật khẩu không đúng.'");
    it.todo("gõ mật khẩu mới thì chỉ báo độ mạnh đổi ngay từng phím");
  });
  describe("ca biên", () => {
    it.todo("mật khẩu mới trùng mật khẩu hiện tại: 'Mật khẩu mới phải khác mật khẩu hiện tại.', không gọi API");
    it.todo("bấm gửi hai lần liên tiếp chỉ gọi API một lần");
  });
  describe("ca lỗi", () => {
    it.todo("WRONG_CURRENT_PASSWORD: 'Mật khẩu hiện tại không đúng.' dưới ô hiện tại, con trỏ về ô đó");
    it.todo("WEAK_PASSWORD từ máy chủ: câu lỗi quy tắc 4 dưới ô mật khẩu mới");
    it.todo("trình duyệt báo offline: khối 'Bạn đang ngoại tuyến', không gọi API");
    it.todo("lỗi mạng khi gửi: khối 'Bạn đang ngoại tuyến', giữ giá trị đã gõ");
    it.todo("máy chủ 500: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("401 UNAUTHENTICATED: đọc lại phiên, AuthGate đưa về '/dang-nhap' với lý do hết phiên");
  });
});
