import { describe, it } from "vitest";

describe("createMockAuthClient (chế độ mock)", () => {
  describe("ca thường", () => {
    it.todo("chưa đăng nhập thì getSession trả anonymous");
    it.todo("admin@kinetiq.local với mật khẩu mẫu đúng trả signed-in với user của meAdminFixture");
    it.todo("sau khi đăng nhập, getSession trả authenticated cả khi tải lại trang (lưu ở localStorage)");
    it.todo("lan.tran@kinetiq.local với mật khẩu tạm TamThoi2026a trả user có mustChangePassword true");
    it.todo("signOut xoá phiên, getSession sau đó trả anonymous");
    it.todo("email viết hoa 'Admin@Kinetiq.local' vẫn khớp tài khoản admin");
  });

  describe("quy tắc sai mật khẩu", () => {
    it.todo("sai lần 1 trả INVALID_CREDENTIALS attemptsRemaining 4");
    it.todo("sai lần 4 trả INVALID_CREDENTIALS attemptsRemaining 1 với lời 'Còn 1 lần thử…'");
    it.todo("sai lần 5 trả ACCOUNT_LOCKED retryAfterSeconds 900 (hiển thị 15 phút)");
    it.todo("đang khoá, nhập đúng mật khẩu vẫn bị ACCOUNT_LOCKED, retryAfterSeconds giảm theo đồng hồ");
    it.todo("khoá được 14 phút 10 giây thì retryAfterSeconds 50 (hiển thị 1 phút)");
    it.todo("hết 15 phút khoá thì nhập đúng đăng nhập được và bộ đếm về 0");
    it.todo("đăng nhập thành công đặt lại bộ đếm: sai tiếp lần 1 lại còn 4 lần");
    it.todo("lần sai cũ hơn cửa sổ 15 phút không còn tính");
    it.todo("email không tồn tại nhận cùng lỗi INVALID_CREDENTIALS như sai mật khẩu");
    it.todo("bộ đếm tính riêng theo từng email");
  });

  describe("ca lỗi", () => {
    it.todo("localStorage bị chặn (Safari riêng tư) thì vẫn đăng nhập được trong phiên tab, không ném lỗi");
    it.todo("dữ liệu mock hỏng trong localStorage thì coi như chưa đăng nhập, bộ đếm về 0");
    it.todo("kết quả trả về là bản sao, sửa user không làm hỏng fixture dùng chung");
  });
});
