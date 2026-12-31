import { describe, it } from "vitest";

describe("/api/me/ai/key", () => {
  it.todo("PUT khoá hãng nhận: 200, keySource own, chỉ có last4; thân phản hồi không chứa khoá");
  it.todo("PUT khoá hãng từ chối: 422 AI_KEY_INVALID, khoá cũ còn nguyên, thông báo không lặp lại khoá");
  it.todo("PUT khoá hết tiền: 422 AI_KEY_NO_CREDIT; mô hình không có: 422 AI_MODEL_NOT_FOUND; 429: AI_RATE_LIMITED; hãng lỗi: 503 AI_UNAVAILABLE");
  it.todo("PUT google thiếu paidTierConfirmed, khoá có khoảng trắng hoặc trường lạ: 400 VALIDATION_FAILED, không gọi hãng");
  it.todo("PATCH mô hình không có: 422 AI_MODEL_NOT_FOUND, mô hình cũ được giữ");
  it.todo("PATCH khi hãng báo khoá hỏng: 422 AI_KEY_INVALID và ownKey.status thành invalid");
  it.todo("PATCH khi chưa có khoá: 404; khoá bị thay trong lúc đang kiểm: 409, khoá mới không bị đổi mô hình");
  it.todo("DELETE có hay không có khoá đều 200; sau đó keySource là default hoặc none theo khoá của máy chủ");
  it.todo("lần PUT thứ 11 trong một phút: 429 RATE_LIMITED, không gọi hãng");
});

describe("/api/me/ai/consent", () => {
  it.todo("tắt processing thì mọi dòng recommendations source llm của người gọi bị xoá, dòng rules còn nguyên");
  it.todo("đồng ý với phiên bản cũ: processing và history trả false, version và acceptedAt trả đúng bản đã lưu");
  it.todo("chưa từng đồng ý: acceptedAt null, version là bản hiện hành");
  it.todo("history true mà processing false, hoặc version khác bản hiện hành: 400");
});

describe("/api/me/ai/profile và /api/me/ai/memories", () => {
  it.todo("PUT profile rồi GET trả đúng goal và addressForm; không làm đổi sự đồng ý đã lưu");
  it.todo("GET memories trả mới nhất trước, chỉ của người gọi");
  it.todo("DELETE ghi nhớ của người khác, đã xoá hoặc mã không phải UUID: 404; ghi nhớ của người khác còn nguyên");
});
