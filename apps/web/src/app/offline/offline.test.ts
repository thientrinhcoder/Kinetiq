import { describe, it } from "vitest";

describe("trang ngoại tuyến /offline", () => {
  describe("ca thường", () => {
    it.todo("GET /offline trả 200, tiêu đề 'Ngoại tuyến · Kinetiq', lời văn tiếng Việt");
    it.todo("có tiêu đề h1 'Bạn đang ngoại tuyến' và giải thích dữ liệu sẽ hiện lại khi có mạng");
    it.todo("nút 'Thử lại' có vùng chạm ít nhất 44×44 (cao 52)");
  });

  describe("nút Thử lại", () => {
    it.todo("khi trang được SW trả thay cho '/chi-so', bấm Thử lại tải lại '/chi-so'");
    it.todo("khi đang ở chính '/offline', bấm Thử lại về '/'");
    it.todo("có mạng trở lại (sự kiện online) thì hiện dòng báo đã có mạng");
  });

  describe("ca biên", () => {
    it.todo("không cuộn ngang ở 402×874 và 430×932");
    it.todo("biểu tượng trang trí có aria-hidden, chữ tự đủ nghĩa");
    it.todo("trang không chứa dữ liệu sức khoẻ nào để an toàn khi bị cache");
  });
});
