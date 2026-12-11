import { describe, it } from "vitest";

describe("scores: phiên bản công thức của lượt tính lại lịch sử", () => {
  it.todo("không đặt KINETIQ_DEV_ALGO_VERSION thì trả ALGO_VERSION");
  it.todo("đặt KINETIQ_DEV_ALGO_VERSION=1.1.1 ngoài production thì trả 1.1.1");
  it.todo("biên: giá trị toàn khoảng trắng coi như không đặt");
  it.todo("lỗi: đặt biến dev khi NODE_ENV=production ném lỗi tiếng Việt, không lặng lẽ bỏ qua");
  it.todo("lỗi: giá trị sai dạng X.Y.Z (ví dụ '1.1' hoặc 'abc') ném lỗi");
});
