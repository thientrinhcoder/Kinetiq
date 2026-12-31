import { describe, it } from "vitest";

describe("POST /api/me/ai/advice", () => {
  it.todo("ngày khác hôm nay hoặc khung khác khung hiện tại: 400 VALIDATION_FAILED, path date hoặc window, không tính lượt");
  it.todo("06:30 sáng: chỉ nhận date hôm qua với window evening");
  it.todo("chưa đồng ý: 200 bản luật, aiStatus consent_required, không gọi hãng AI");
  it.todo("gọi lần hai khi số chưa đổi: trả bản đã lưu, không gọi hãng AI, bộ đếm không tăng");
  it.todo("force khi đã có bản còn khớp: gọi hãng AI và tính một lượt; hỏng thì giữ nhận định cũ, aiStatus error hoặc quota");
  it.todo("hai yêu cầu cùng lúc: một lời gọi hãng AI, một lượt, hai phản hồi giống nhau");
  it.todo("có buổi tập mới hoặc kê bài đổi: GET không còn insight, aiStatus available; Strain chênh 0,2 thì insight còn");
});
