import { describe, it } from "vitest";

describe("TextField", () => {
  describe("ca thường", () => {
    it.todo("label nối với input qua htmlFor và id tự sinh bằng useId");
    it.todo("id truyền vào được dùng thay cho id tự sinh");
    it.todo("input cỡ chữ 16px (text-body) để Safari iOS không tự phóng to");
    it.todo("ô cao 48px, viền border-strong (3,88:1 trên surface)");
    it.todo("suffix 'kg' hiện ở cuối ô, cùng hàng với giá trị");
    it.todo("required thêm chữ '(bắt buộc)' vào nhãn, không chỉ dấu sao");
  });
  describe("trạng thái", () => {
    it.todo("focus bàn phím: khung đổi viền focus và vẽ outline 2px qua has-[input:focus-visible]");
    it.todo("demoState='focus' vẽ tĩnh vòng focus trên khung");
    it.todo("vô hiệu: nền bg, chữ và nhãn text-subtle (6,79:1), viền border");
  });
  describe("ca lỗi", () => {
    it.todo("có error thì input aria-invalid='true' và khung viền danger");
    it.todo("thông báo lỗi có biểu tượng CircleAlert và chữ, không chỉ đổi màu");
    it.todo("aria-describedby trỏ tới cả lỗi và gợi ý, lỗi đứng trước");
    it.todo("không có error thì không đặt aria-invalid");
  });
  describe("trợ năng", () => {
    it.todo("placeholder không thay nhãn; nhãn luôn hiển thị");
    it.todo("biểu tượng lỗi aria-hidden");
  });
});
