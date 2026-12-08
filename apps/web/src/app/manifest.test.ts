import { describe, it } from "vitest";

describe("manifest", () => {
  describe("ca thường", () => {
    it.todo("name và short_name đều là 'Kinetiq'");
    it.todo("lang là 'vi', dir là 'ltr'");
    it.todo("display là 'standalone'");
    it.todo("theme_color và background_color là '#0a0c0f', trùng --color-bg");
    it.todo("start_url là '/?nguon=pwa' và scope là '/'");
    it.todo("id cố định là '/' để đổi start_url sau này không tạo app mới");
  });

  describe("biểu tượng", () => {
    it.todo("có icon-192.png và icon-512.png với purpose 'any'");
    it.todo("có icon-maskable-192.png và icon-maskable-512.png với purpose 'maskable'");
    it.todo("không có mục nào gộp purpose 'any maskable'");
    it.todo("mọi src trỏ tới tệp có thật trong apps/web/public");
  });

  describe("phục vụ", () => {
    it.todo("GET /manifest.webmanifest trả 200 và JSON hợp lệ");
    it.todo("HTML trang chủ có <link rel=\"manifest\" href=\"/manifest.webmanifest\">");
  });

  describe("ca lỗi", () => {
    it.todo("start_url nằm trong scope, nếu không trình duyệt bỏ qua start_url");
  });
});

describe("thẻ Apple trong layout", () => {
  it.todo("có apple-touch-icon 180, 167, 152, 120 và một thẻ không sizes trỏ 180");
  it.todo("có apple-touch-startup-image cho 402×874 và 430×932 @3x, media khớp chính xác tài liệu Design");
  it.todo("có meta apple-mobile-web-app-capable = yes và mobile-web-app-capable = yes");
  it.todo("có meta apple-mobile-web-app-title = Kinetiq");
  it.todo("apple-mobile-web-app-status-bar-style chỉ xuất hiện một lần, giá trị black-translucent");
  it.todo("theme-color chỉ xuất hiện một lần, giá trị #0a0c0f");
});
