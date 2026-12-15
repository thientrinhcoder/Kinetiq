import { describe, it } from "vitest";

describe("readAdviceWriterConfig", () => {
  it.todo("có ANTHROPIC_API_KEY và ADVICE_MODEL thì trả đúng khoá và model");
  it.todo("ADVICE_MODEL trống hoặc toàn khoảng trắng thì dùng DEFAULT_ADVICE_MODEL");
  it.todo("biên: khoá có khoảng trắng hai đầu được cắt");
  it.todo("thiếu ANTHROPIC_API_KEY hoặc khoá chỉ có khoảng trắng thì trả null để dùng bản luật");
  it.todo("lỗi: không bao giờ ghi khoá ra console, kể cả khi model trống");
});
