import { describe, it } from "vitest";

describe("GarminHistoryService.get", () => {
  it.todo("vừa xong 28 ngày đầu, chưa bấm gì: loadedFrom là đầu cửa sổ, ba lựa chọn 3m, 1y, 2y, load null");
  it.todo("đã nạp 3 tháng: chỉ còn lựa chọn 1y và 2y, số ngày tính từ ngày cũ nhất đã nạp");
  it.todo("chưa kết nối: blockedBy not_connected, options rỗng; tiến độ cũ vẫn hiện");
  it.todo("28 ngày đầu chưa xong: blockedBy initial_load, loadedFrom null");
  it.todo("người khác không thấy tiến độ của nhau, kể cả Admin");
});

describe("GarminHistoryService.start", () => {
  it.todo("bấm 1y lần đầu: 202, pending, daysLoaded 0, đúng một job history-extend 4 khúc");
  it.todo("đang pending, running hoặc paused: 409 CONFLICT, không xếp job");
  it.todo("khoảng đã nạp: 409 CONFLICT \"Khoảng này đã được nạp rồi.\"");
  it.todo("chưa kết nối hoặc key hỏng: 409 SOURCE_NOT_CONNECTED");
  it.todo("hai lần bấm cùng lúc: một 202, một 409, một job");
  it.todo("lỗi: hàng đợi không ghi được thì tiến độ cũng không đổi");
});

describe("tạm dừng, nạp tiếp, huỷ", () => {
  it.todo("tạm dừng khi pending: job đã hẹn chạy tới giờ thì tự bỏ qua");
  it.todo("nạp tiếp sau paused hoặc failed: xếp job mới từ điểm dừng");
  it.todo("huỷ: cancelled, số ngày đã nạp và dữ liệu giữ nguyên, bấm lại thì đi tiếp từ điểm dừng");
  it.todo("không có lượt phù hợp: 409 CONFLICT với câu tiếng Việt");
});

describe("estimateHistoryLoad", () => {
  it.todo("28 ngày: 9 phút, 0 đêm; 62 ngày: 20 phút, 1 đêm; 337 ngày: 109 phút, 4 đêm; 702 ngày: 226 phút, 8 đêm");
  it.todo("nguồn đã hết sau 28 ngày trống: loadedFrom là ngày có dữ liệu cuối cùng, không phải ngày đã hỏi tới");
});
