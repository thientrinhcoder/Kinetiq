import { describe, it } from "vitest";

describe("parseTrendRange (?khoang=)", () => {
  it.todo("'7', '30', '90' cho đúng 7, 30, 90");
  it.todo("thiếu tham số cho mặc định 30");
  it.todo("giá trị lạ '14', 'abc', '30.5', '-7', '' cho 30, không ném lỗi");
  it.todo("có khoảng trắng hai đầu ' 90 ' vẫn cho 90");
  it.todo("tham số lặp ?khoang=90&khoang=7 lấy giá trị đầu là 90");
});

describe("trendRangeLabel", () => {
  it.todo("7 hiển thị '7 ngày', 30 hiển thị '30 ngày', 90 hiển thị '90 ngày'");
});
