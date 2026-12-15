import { describe, it } from "vitest";

describe("loadToday", () => {
  it.todo("chế độ mock trả fixture theo kịch bản và không đọc cookie");
  it.todo("chế độ api gọi GET /api/today?date=YYYY-MM-DD và chuyển tiếp header cookie của yêu cầu");
  it.todo("không có cookie thì không đặt header cookie");
  it.todo("API trả 401 thì ném ApiClientError kind 'unauthorized'");
  it.todo("API 5xx hoặc mất mạng thì ném ApiClientError để trang hiện trạng thái lỗi");
  it.todo("phản hồi lệch hợp đồng thì ném ApiClientError kind 'contract'");
  it.todo("chế độ api có window thì gọi GET /api/today?date=&window=training; không có window thì không gửi tham số");
  it.todo("isWindowNotOpenError: 400 có details path 'window' là true; 400 khác, 5xx, lỗi mạng là false");
});
