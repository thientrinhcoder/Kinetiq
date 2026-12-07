import { describe, it } from "vitest";

describe("AdminForbidden", () => {
  describe("ca thường", () => {
    it.todo("h1 'Bạn không có quyền xem trang này' và giải thích chỉ Admin dùng được Quản trị gia đình");
    it.todo("nút 'Về Hôm nay' là liên kết tới '/', cao 48px");
    it.todo("headingLevel=3 thì tiêu đề là h3 (trang thử)");
  });
  describe("ca biên", () => {
    it.todo("không cuộn ngang ở 402×874 và 430×932; chữ xuống dòng trong max-w-80");
  });
  describe("trợ năng", () => {
    it.todo("không dùng role='alert'; vòng trang trí và biểu tượng aria-hidden");
    it.todo("liên kết 'Về Hôm nay' có vòng focus và vùng chạm ≥ 44×44");
    it.todo("giảm chuyển động: không mờ dần khi hiện");
  });
});
