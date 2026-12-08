import { describe, it } from "vitest";

describe("parseRetryAfter", () => {
  it.todo("'120' trả 120");
  it.todo("'0' trả 0");
  it.todo("ngày HTTP trong tương lai trả số giây còn lại, làm tròn lên");
  it.todo("ngày HTTP đã qua trả 0");
  it.todo("null, chuỗi rỗng, chữ, số âm, số thập phân trả undefined");
});

describe("retryAfterFromBody", () => {
  it.todo("thân SyncCooldownError { error: { retryAfterSec: 252 } } trả 252");
  it.todo("retryAfterSec 300 (biên trên của hợp đồng) trả 300; 1 trả 1");
  it.todo("thiếu error, thiếu retryAfterSec, null, chuỗi, mảng trả undefined");
  it.todo("retryAfterSec 0, số âm, số thập phân, chuỗi '252' trả undefined");
});

describe("ApiClientError", () => {
  it.todo("instanceof Error và ApiClientError, name là ApiClientError");
  it.todo("isApiClientError nhận đúng lỗi của lớp, từ chối Error thường");
  it.todo("userMessage cho unauthorized nhắc đăng nhập lại");
  it.todo("userMessage cho forbidden nói không có quyền");
  it.todo("userMessage cho rate_limited 45 giây ghi 'sau 45 giây'");
  it.todo("userMessage cho rate_limited 120 giây ghi 'sau 2 phút', 130 giây làm tròn lên 3 phút");
  it.todo("userMessage cho http 4xx dùng thông điệp máy chủ nếu có");
  it.todo("userMessage cho http 5xx không lộ thông điệp nội bộ");
  it.todo("userMessage cho contract không lộ chi tiết schema");
});
