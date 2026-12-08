import { describe, it } from "vitest";

describe("khung ứng dụng (layout gốc)", () => {
  describe("tài liệu HTML", () => {
    it.todo("thẻ html mang lang=\"vi\"");
    it.todo("thẻ meta viewport có width=device-width, initial-scale=1, viewport-fit=cover");
    it.todo("thẻ meta theme-color là #0a0c0f, trùng --color-bg");
    it.todo("tiêu đề trang mặc định là 'Kinetiq', trang con dạng 'Chỉ số · Kinetiq'");
    it.todo("không khoá phóng to: viewport không có user-scalable=no hay maximum-scale=1");
  });

  describe("nền tối và token", () => {
    it.todo("body dùng nền --color-bg và chữ --color-text, không có chế độ sáng");
    it.todo("globals.css import tailwindcss trước rồi tới tokens.css và motion.css");
    it.todo("lớp shadcn bg-background, bg-primary, ring-ring trỏ về token Kinetiq");
    it.todo("lớp mặc định của Tailwind như text-sm, bg-zinc-900 không sinh CSS");
  });

  describe("vùng an toàn và cuộn", () => {
    it.todo("đầu trang đệm trên bằng --safe-top nên chữ 'Kinetiq' không nằm dưới Dynamic Island");
    it.todo("vùng nội dung đệm đáy bằng --tabbar-total cộng 16px, thẻ cuối không bị thanh đáy che");
    it.todo("không cuộn ngang ở khung 402×874");
    it.todo("không cuộn ngang ở khung 430×932");
    it.todo("trên màn rộng 1280px cột ứng dụng giữ tối đa 480px và căn giữa");
    it.todo("chuỗi rất dài không khoảng trắng trong nội dung vẫn không gây cuộn ngang");
  });

  describe("chuyển tiếp /api/*", () => {
    it.todo("GET /api/health cùng origin được chuyển tới KINETIQ_API_URL/api/health và trả 200");
    it.todo("thiếu KINETIQ_API_URL thì chuyển tới http://localhost:3001");
    it.todo("giữ nguyên đường dẫn con và chuỗi truy vấn, ví dụ /api/sync/runs?limit=5");
    it.todo("api không chạy thì /api/health trả lỗi 5xx, trang giao diện vẫn trả 200");
  });
});
