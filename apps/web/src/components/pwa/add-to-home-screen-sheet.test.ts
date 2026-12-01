import { describe, it } from "vitest";

describe("tấm trượt 'Thêm vào MH chính'", () => {
  describe("hiển thị", () => {
    it.todo("trên Safari iPhone ở '/' chưa standalone, hiện sau khoảng 2 giây");
    it.todo("có role dialog, aria-modal, aria-labelledby trỏ tiêu đề, aria-describedby trỏ mô tả");
    it.todo("ba bước là <ol>, lời văn đúng tài liệu Design");
    it.todo("khi mở, tiêu điểm đặt vào tiêu đề; nội dung phía sau mang inert");
  });

  describe("đóng", () => {
    it.todo("bấm 'Đã hiểu' đóng và ghi kinetiq.a2hs.dismissed = '1'");
    it.todo("bấm nút × (aria-label 'Đóng hướng dẫn cài đặt') đóng và ghi khoá");
    it.todo("chạm nền mờ đóng và ghi khoá");
    it.todo("nhấn Esc đóng và ghi khoá");
    it.todo("vuốt tấm trượt xuống quá ngưỡng thì đóng, vuốt ngắn thì bật về chỗ cũ");
    it.todo("đóng xong tiêu điểm trả về phần tử trước đó, inert được gỡ");
    it.todo("đã đóng thì tải lại trang không hiện lại");
  });

  describe("trợ năng và chuyển động", () => {
    it.todo("nút × 44×44, nút Đã hiểu cao 52 rộng hết cột");
    it.todo("prefers-reduced-motion: tấm trượt chỉ mờ dần, không trượt lên");
    it.todo("cỡ chữ lớn thì tấm trượt cuộn trong, tối đa 85dvh");
    it.todo("đệm đáy bằng safe-area-inset-bottom cộng 16px");
  });

  describe("ca lỗi", () => {
    it.todo("localStorage bị chặn thì vẫn đóng được và không hiện lại trong phiên");
  });
});
