import { describe, it } from "vitest";

describe("PasskeyBanner", () => {
  describe("ca thường", () => {
    it.todo("tiêu đề 'Thêm passkey để đăng nhập nhanh và an toàn hơn' và mô tả Face ID hoặc Touch ID");
    it.todo("bấm 'Thêm passkey' gọi onAdd");
    it.todo("bấm nút đóng 'Để sau' gọi onDismiss; banner không tự ẩn, nơi gọi quyết định");
  });
  describe("trạng thái", () => {
    it.todo("adding: nút 'Đang chờ passkey…' aria-busy, nút đóng vô hiệu");
  });
  describe("trợ năng", () => {
    it.todo("là section aria-labelledby trỏ tới tiêu đề h2");
    it.todo("nút đóng 44×44 ở góc phải trên, có nhãn 'Để sau', không đè chữ (pr-14)");
    it.todo("hiện bằng animate-fade-in, tắt khi giảm chuyển động");
  });
});
