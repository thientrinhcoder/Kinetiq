import { describe, it } from "vitest";

describe("createAiClient", () => {
  it.todo("mỗi hãng: ba mảnh chữ trong luồng thì onText nhận đủ ba mảnh đúng thứ tự và text là chữ ghép lại");
  it.todo("lượt gọi công cụ rồi gửi lại raw thì yêu cầu sau có nguyên khối suy luận và chữ ký của hãng");
  it.todo("raw của hãng khác thì bị bỏ, chỉ gửi chữ của lượt đó");
  it.todo("tham số công cụ là JSON đứt đoạn thì input là undefined, không phải đối tượng thiếu trường");
  it.todo("Claude chuyển mô hình giữa chừng thì raw bỏ suy luận và lời gọi công cụ trước điểm chuyển, giữ khối fallback");
  it.todo("stop_reason schema_enforcement_failed thì ném AI_UNAVAILABLE và không trả lời gọi công cụ");
  it.todo("Gemini trả 400 có API_KEY_INVALID thì ném AI_KEY_INVALID; 400 FAILED_PRECONDITION thì ném AI_KEY_NO_CREDIT");
  it.todo("OpenAI trả 429 credit_balance_exhausted thì ném AI_KEY_NO_CREDIT, 429 rate_limit_exceeded thì ném AI_RATE_LIMITED");
  it.todo("OpenRouter báo lỗi giữa luồng sau HTTP 200 thì phân loại theo mã trong thân");
  it.todo("người gọi huỷ thì ném AbortError; quá hạn thì ném AI_UNAVAILABLE");
  it.todo("lỗi của hãng lặp lại khoá thì AiProviderError không chứa khoá trong message, cause hay stack");
  it.todo("AI_TEST_BASE_URL_* bị từ chối khi NODE_ENV=production và khi không trỏ vào loopback");
});
