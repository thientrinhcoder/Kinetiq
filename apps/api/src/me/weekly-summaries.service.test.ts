import { describe, it } from "vitest";

describe("WeeklySummariesService", () => {
  it.todo("listSummaries trả tối đa limit tuần, sắp week_start giảm dần, đúng payload đã lưu");
  it.todo("biên: chưa có tuần nào thì summaries rỗng");
  it.todo("listAlerts chỉ trả cảnh báo trong [from, to], cùng ngày sắp theo mã, alert lấy từ payload");
  it.todo("patchPrefs chưa có dòng notification_prefs thì tạo dòng, giữ mặc định 06:30, 22:00 của cột khác");
  it.todo("patchPrefs đã có dòng thì chỉ đổi weekly_summary_time, không đụng giờ nhắc nhật ký");
  it.todo("readPrefs cắt giây của cột time: '20:47:00' thành '20:47'");
  it.todo("lỗi: payload đã lưu lệch hợp đồng thì ném lỗi (500), không trả số sai");
  it.todo("cách ly: mọi truy vấn chạy trong UserContextService.run và lọc theo session.user.id");
});
