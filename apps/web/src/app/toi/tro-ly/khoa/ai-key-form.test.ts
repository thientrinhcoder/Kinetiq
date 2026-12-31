import { describe, it } from "vitest";

describe("Nhập khoá AI riêng", () => {
  it.todo("Khoá trống, 15 ký tự, 401 ký tự, có dấu cách hay dấu tiếng Việt: lỗi đúng câu và không gọi API");
  it.todo("Đổi hãng: ô khoá trống, mô hình về mặc định, ô thanh toán Gemini bỏ tích");
  it.todo("Gemini chưa tích ô thanh toán: không gọi API");
  it.todo("422 AI_KEY_INVALID: tiêu điểm về ô khoá và chọn sẵn chữ; khoá vẫn trong ô");
  it.todo("429 AI_RATE_LIMITED: nói hãng giới hạn; 429 RATE_LIMITED: nói bạn kiểm tra quá nhanh");
  it.todo("503 và mất mạng: hai thông báo khác nhau, đều nói khoá chưa được lưu hay chưa gửi");
  it.todo("Lưu được: về trang cài đặt, URL, storage và HTML không chứa khoá");
});
