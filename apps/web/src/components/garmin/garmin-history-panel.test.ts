import { describe, it } from "vitest";

describe("GarminHistoryPanel", () => {
  it.todo("blockedBy initial_load hoặc not_connected: không dựng mục");
  it.todo("chưa nạp: ba lựa chọn kèm ngày đầu và số đêm; chưa gọi API nào cho tới khi bấm nút nạp");
  it.todo("historyDurationText: 0 đêm và 9 phút → khoảng 9 phút; 4 đêm → khoảng 4 đêm");
  it.todo("pending có nextRunAt: ghi giờ nạp tiếp theo giờ Việt Nam; có lastError thì ghi lời lỗi và giờ thử lại");
  it.todo("đang nạp: có Tạm dừng và Huỷ nạp; tạm dừng hoặc failed: có Nạp tiếp và Huỷ nạp");
  it.todo("sourceExhausted: báo đã dừng sau 28 ngày liền không có dữ liệu, vẫn cho chọn khoảng để nạp tiếp");
  it.todo("bấm Tạm dừng khi máy chủ vừa nạp xong (409): hiện lời lỗi và đọc lại trạng thái");
});
