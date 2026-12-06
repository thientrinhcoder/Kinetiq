import { describe, it } from "vitest";

describe("hasReadableSessionCookie", () => {
  it.todo("'kinetiq.session_token=abc' và '__Secure-kinetiq.session_token=abc' trả true");
  it.todo("chuỗi cookie không có cookie phiên (chỉ kinetiq_thu_ben) trả false");
  it.todo("chuỗi rỗng trả false");
});

describe("describeSession", () => {
  it.todo("authenticated thành 'Đã đăng nhập'");
  it.todo("anonymous thành 'Chưa đăng nhập (401)'");
  it.todo("offline thành 'Ngoại tuyến, chưa kiểm được'");
  it.todo("unavailable status 503 thành 'Máy chủ lỗi (503)', không status thành 'Máy chủ lỗi'");
});

describe("AuthSessionProbe trên /thu-pwa", () => {
  describe("ca thường", () => {
    it.todo("đã đăng nhập: 'Đã đăng nhập', 'admin@kinetiq.local · Admin', hasPasskey 'Có' hoặc 'Không'");
    it.todo("cookie phiên HttpOnly: dòng JavaScript đọc được cookie phiên là 'Không (đúng: HttpOnly)'");
    it.todo("sessionStorage không có khoá kinetiq nào: '0'");
    it.todo("bấm 'Kiểm lại phiên' gọi lại GET /api/me và cập nhật 'Kiểm lúc'");
    it.todo("app quay lại từ nền (visibilitychange visible) thì tự kiểm lại");
  });
  describe("giữ phiên PWA", () => {
    it.todo("đóng hẳn trình duyệt rồi mở lại (cookie 30 ngày) vẫn 'Đã đăng nhập'");
    it.todo("chạy standalone: dòng standalone là 'Có'");
    it.todo("mở lại '/' ở chế độ standalone còn phiên thì không bị chuyển về '/dang-nhap'");
  });
  describe("ca biên và lỗi", () => {
    it.todo("chưa đăng nhập: 'Chưa đăng nhập (401)' và liên kết 'Đăng nhập rồi quay lại đây' tới '/dang-nhap?tiep=%2Fthu-pwa'");
    it.todo("mất mạng: 'Ngoại tuyến, chưa kiểm được'");
    it.todo("sessionStorage bị chặn: 'Không đọc được'");
    it.todo("chế độ mock: nguồn dữ liệu 'mock' và trạng thái theo phiên giả");
  });
});

describe("service worker với đường auth", () => {
  it.todo("GET '/api/me' không bị service worker chặn hay lưu cache");
  it.todo("GET '/api/auth/get-session' và '/api/auth/passkey/generate-authenticate-options' không bị chặn hay lưu cache");
  it.todo("POST '/api/auth/passkey/verify-authentication' đi thẳng ra mạng");
});
