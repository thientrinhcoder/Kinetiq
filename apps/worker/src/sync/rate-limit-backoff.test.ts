import { describe, it } from "vitest";

describe("planRateLimitRetry", () => {
  it.todo("job đầu (0 lần trước) với Retry-After 120: thử lại lần 1 sau 120 giây");
  it.todo("đã thử 2 lần: thử lại lần 3; đã thử 3 lần: dừng với lời 'sau 3 lần thử lại'");
  it.todo("thiếu retryAfterSec: chờ mặc định 60 giây");
  it.todo("biên: Retry-After 0 hoặc 1 giây được nâng lên tối thiểu 2 giây");
  it.todo("biên: Retry-After đúng 900 giây vẫn thử lại; 901 giây thì dừng với lời 'chờ khoảng 16 phút'");
  it.todo("Retry-After lẻ (12,3 giây) làm tròn lên 13");
  it.todo("lỗi: số lần trước âm, không nguyên hoặc NaN coi như hết lượt, không lặp vô hạn");
  it.todo("lời nhắn chờ: dưới 60 giây ghi 'giây', từ 60 giây ghi 'phút' làm tròn lên, kèm 'lần n/3'");
});
