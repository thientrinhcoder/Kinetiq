import { describe, it } from "vitest";

describe("shouldShowPasskeyBanner", () => {
  it.todo("Admin chưa có passkey, máy hỗ trợ, chưa ẩn thì hiện");
  it.todo("thành viên (member) không bao giờ thấy banner");
  it.todo("Admin đã có passkey (hasPasskey true) không thấy banner");
  it.todo("máy không hỗ trợ passkey thì không hiện");
  it.todo("đã bấm 'Để sau' trên máy này thì không hiện");
});

describe("PasskeyAdminBanner", () => {
  describe("ca thường", () => {
    it.todo("trên màn 'Hôm nay', Admin admin@kinetiq.local chưa có passkey thấy 'Thêm passkey để đăng nhập nhanh và an toàn hơn'");
    it.todo("bấm 'Thêm passkey' đăng ký ngay với tên theo thiết bị, nút 'Đang chờ passkey…'");
    it.todo("thêm xong: gọi refresh(), banner ẩn, hiện 'Đã thêm passkey. Lần sau bạn có thể đăng nhập bằng Face ID hoặc Touch ID.'");
    it.todo("bấm 'Để sau': banner ẩn và lưu khoá theo user id trong localStorage");
  });
  describe("ca biên", () => {
    it.todo("tải lại trang sau khi bấm 'Để sau' thì banner không hiện lại cho Admin đó");
    it.todo("Admin khác đăng nhập trên cùng máy vẫn thấy banner");
    it.todo("đang tải phiên hoặc chưa đăng nhập thì không dựng gì");
    it.todo("dựng trên máy chủ không hiện banner, không lệch hydrate");
    it.todo("chế độ mock: không hiện vì passkey báo không hỗ trợ");
  });
  describe("ca lỗi", () => {
    it.todo("người dùng huỷ hộp thoại: banner giữ nguyên, hiện 'Đã huỷ thêm passkey.'");
    it.todo("máy chủ từ chối: 'Chưa thêm được passkey. Hãy thử lại sau ít phút.' role='alert'");
    it.todo("mất mạng: khối 'Bạn đang ngoại tuyến', không gọi API");
  });
});
