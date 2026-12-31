import { describe, it } from "vitest";

describe("SentenceGuard", () => {
  it.todo("chữ tới từng ký tự hay một cục đều phát ra cùng một chuỗi");
  it.todo("không cắt câu ở '8.432', '1.' đầu dòng hay giữa cặp **");
  it.todo("mục danh sách bị bỏ thì mất cả dòng, dòng trống tách đoạn còn nguyên");
});

describe("runChat", () => {
  it.todo("gọi công cụ rồi trả lời: phát nhãn công cụ, gom dẫn chứng không trùng, cộng token mọi vòng");
  it.todo("mô hình gọi công cụ mãi thì dừng sau 6 vòng với OUT_OF_ROUNDS_NOTE");
  it.todo("signal bị huỷ giữa câu: status stopped, giữ phần chữ đã phát");
  it.todo("AiProviderError giữa chừng: status failed đúng mã, giữ phần chữ đã phát");
  it.todo("lượt gửi lại trong cùng vòng giữ nguyên raw; lịch sử chỉ gửi chữ");
  it.todo("công cụ lạ hay gọi quá 8 công cụ một vòng trả kết quả lỗi, không ném");
});

describe("cutHistory", () => {
  it.todo("giữ các cặp hỏi đáp mới nhất trong ngân sách, bỏ câu hỏi chưa có trả lời, luôn bắt đầu bằng người dùng");
});
