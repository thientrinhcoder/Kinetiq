import { describe, it } from "vitest";

describe("ConfirmSheet", () => {
  describe("ca thường", () => {
    it.todo("role dialog, aria-modal, aria-labelledby trỏ tiêu đề, aria-describedby trỏ mô tả");
    it.todo("khi mở, focus vào tiêu đề và nội dung phía sau mang inert");
    it.todo("bấm nút xác nhận gọi onConfirm; bấm nút huỷ, ×, nền mờ hoặc Esc gọi onCancel");
    it.todo("đóng xong trả focus về phần tử đã mở và gỡ inert");
    it.todo("confirmVariant='danger' dùng nút danger cho nút xác nhận");
  });
  describe("ca biên", () => {
    it.todo("busy: nút xác nhận có aria-busy và vòng xoay, nút huỷ bị vô hiệu");
    it.todo("busy: Esc, ×, nền mờ và vuốt xuống không gọi onCancel");
    it.todo("vuốt xuống quá 96px đóng, vuốt ngắn thì bật về chỗ cũ");
    it.todo("prefers-reduced-motion: tấm chỉ mờ dần, không trượt lên");
  });
  describe("ca lỗi", () => {
    it.todo("onConfirm ném lỗi không làm tấm tự đóng; nơi gọi quyết định đóng");
  });
});
