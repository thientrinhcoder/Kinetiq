import { describe, it } from "vitest";

describe("PasswordSections trong /toi", () => {
  it.todo("member thấy khối 'Đổi mật khẩu', không thấy khối 'Đặt lại mật khẩu cho thành viên'");
  it.todo("admin thấy cả 'Đổi mật khẩu' và 'Đặt lại mật khẩu cho thành viên'");
  it.todo("chưa có phiên thì không vẽ khối nào");
  it.todo("hai khối nằm sau chỗ dành cho khối Passkey và trước nút 'Đăng xuất'");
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

describe("PasswordResetSection: khối 'Đặt lại mật khẩu cho thành viên'", () => {
  describe("ca thường", () => {
    it.todo("đặt cho lan.tran@kinetiq.local: khối xanh 'Đã đặt mật khẩu tạm cho lan.tran@kinetiq.local.', hai ô được xoá");
    it.todo("sau khi đặt, thành viên đăng nhập bằng mật khẩu tạm thì bị đưa sang '/doi-mat-khau'");
    it.todo("sau khi đặt, mật khẩu cũ của thành viên nhận 'Email hoặc mật khẩu không đúng.'");
    it.todo("sau khi đặt, phiên đang mở của thành viên bị đăng xuất");
  });
  describe("ca lỗi", () => {
    it.todo("MEMBER_NOT_FOUND: 'Không tìm thấy thành viên có email này trong gia đình.' dưới ô email");
    it.todo("email sai định dạng 'lan.tran@' báo như MEMBER_NOT_FOUND, không gọi API");
    it.todo("CANNOT_RESET_OWN_PASSWORD: 'Bạn không thể tự đặt lại mật khẩu của mình ở đây. Hãy dùng mục Đổi mật khẩu.' dưới ô email");
    it.todo("WEAK_PASSWORD: câu lỗi quy tắc 4 dưới ô mật khẩu tạm");
    it.todo("FORBIDDEN: khối đỏ 'Bạn không có quyền thực hiện thao tác này.'");
    it.todo("trình duyệt báo offline hoặc lỗi mạng: khối 'Bạn đang ngoại tuyến', không mất giá trị đã gõ");
    it.todo("máy chủ 500: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("401 UNAUTHENTICATED: đọc lại phiên và về '/dang-nhap'");
  });
});
