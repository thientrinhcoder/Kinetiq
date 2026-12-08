import { describe, it } from "vitest";

describe("PasswordStrength", () => {
  describe("ca thường", () => {
    it.todo("ô trống: ba điều kiện 'chưa đạt', tóm tắt 'Đạt 0/3 yêu cầu', ba nấc màu ring-track");
    it.todo("'matkhau' đạt 'Có chữ cái', tóm tắt 'Đạt 1/3 yêu cầu', một nấc text-muted");
    it.todo("'bienhoa2026x' đạt cả ba: tóm tắt 'Mật khẩu đã đạt yêu cầu' màu success, ba nấc success");
  });
  describe("trợ năng", () => {
    it.todo("mỗi điều kiện có biểu tượng (dấu tích hoặc vòng tròn) và chữ ẩn ': đạt' / ': chưa đạt'");
    it.todo("thanh ba nấc aria-hidden; không đặt aria-live để khỏi đọc lại mỗi phím");
    it.todo("id truyền vào để ô mật khẩu nối qua aria-describedby");
    it.todo("thanh nấc không chuyển màu khi bật giảm chuyển động");
  });
});
