import { describe, it } from "vitest";

describe("shouldRegisterServiceWorker", () => {
  it.todo("bản production, có navigator.serviceWorker, ngữ cảnh an toàn (HTTPS) thì đăng ký");
  it.todo("localhost qua http vẫn là ngữ cảnh an toàn nên đăng ký");
  it.todo("chế độ dev không có cờ thì không đăng ký");
  it.todo("chế độ dev có NEXT_PUBLIC_KINETIQ_SW_DEV='1' thì đăng ký");
  it.todo("cờ có giá trị khác '1' (ví dụ 'true', '0') thì không bật ở dev");
  it.todo("trình duyệt không có navigator.serviceWorker thì không đăng ký, không ném lỗi");
  it.todo("http://<ip LAN> không phải ngữ cảnh an toàn thì không đăng ký");
});

describe("đăng ký service worker ở client", () => {
  it.todo("đăng ký sau sự kiện load, không chặn lần vẽ đầu");
  it.todo("đăng ký '/sw.js' với scope '/' và updateViaCache 'none'");
  it.todo("đăng ký thất bại thì chỉ ghi cảnh báo, giao diện không đổi");
});

describe("public/sw.js", () => {
  describe("cài đặt (install)", () => {
    it.todo("cache trước '/offline', biểu tượng và tệp /_next/static mà trang ngoại tuyến tham chiếu");
    it.todo("tên cache có phiên bản dạng 'kinetiq-static-v<N>'");
    it.todo("một tài sản phụ tải lỗi không làm hỏng việc cache trang ngoại tuyến");
  });

  describe("kích hoạt (activate)", () => {
    it.todo("xoá mọi cache 'kinetiq-*' khác phiên bản hiện tại");
    it.todo("không xoá cache không thuộc Kinetiq");
    it.todo("clients.claim để trang đang mở được điều khiển ngay, không tự tải lại trang");
  });

  describe("điều hướng", () => {
    it.todo("có mạng thì trả phản hồi mạng, không lưu HTML trang vào cache");
    it.todo("mất mạng thì trả trang '/offline' đã cache, mã 200, URL trên thanh địa chỉ giữ nguyên");
    it.todo("mất mạng và chưa có cache trang ngoại tuyến thì trả lỗi mạng gốc");
  });

  describe("dữ liệu cá nhân", () => {
    it.todo("yêu cầu '/api/*' không bao giờ bị chặn hay lưu cache, kể cả khi mất mạng");
    it.todo("yêu cầu không phải GET đi thẳng ra mạng");
    it.todo("yêu cầu khác origin đi thẳng ra mạng");
    it.todo("yêu cầu RSC (header RSC hoặc tham số _rsc) không lưu cache");
    it.todo("phản hồi có Cache-Control 'no-store' hoặc 'private' không lưu cache");
    it.todo("phản hồi có Vary: Cookie không lưu cache");
  });

  describe("tài sản tĩnh", () => {
    it.todo("/_next/static/*, /icons/*, /splash/* dùng cache trước, thiếu thì lấy mạng rồi lưu");
    it.todo("phản hồi lỗi 404/500 hay opaque không lưu cache");
  });
});
