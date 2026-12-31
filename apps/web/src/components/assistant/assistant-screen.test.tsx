import { describe, it } from "vitest";

describe("AssistantScreen: màn trò chuyện", () => {
  it.todo("chưa đồng ý: hiện thẻ Xem và quyết định; câu khẩn cấp vẫn gửi được và có nút Gọi 115");
  it.todo("tin khẩn cấp: liên kết tel:115 là nút chính duy nhất");
  it.todo("Enter trên bàn phím rời: gửi; Shift+Enter hoặc Enter khi đang ghép dấu: không gửi");
  it.todo("đang trả lời: ô chữ trống thì nút là Dừng trả lời, có chữ thì là Gửi câu hỏi và Enter gửi được");
  it.todo("chạm đúp nút gửi: không dừng câu vừa gửi");
  it.todo("đang đọc phía trên khi chữ chạy: không bị kéo xuống, có nút Xuống câu mới nhất");
  it.todo("trả lời xong: trình đọc màn hình đọc câu trả lời một lần, không đọc từng mảnh");
});
