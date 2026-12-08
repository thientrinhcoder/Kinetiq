import { describe, it } from "vitest";

describe("AuthNotice", () => {
  describe("ca thường", () => {
    it.todo("tone 'danger' có role='alert', viền danger trên nền recovery-low-soft");
    it.todo("tone 'info' và 'success' có role='status'");
    it.todo("có description thì hiện dòng thứ hai dưới tiêu đề đậm");
    it.todo("icon truyền vào thay biểu tượng mặc định của tone (ví dụ ổ khoá khi bị khoá)");
  });
  describe("trợ năng", () => {
    it.todo("mỗi tone có biểu tượng khác nhau và câu chữ, màu không là tín hiệu duy nhất");
    it.todo("biểu tượng aria-hidden; chữ dùng cặp text trên *-soft đã đo trong contrast-report.md");
  });
});
