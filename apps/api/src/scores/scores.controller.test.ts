import { describe, it } from "vitest";

describe("scores: GET /api/scores/:date", () => {
  describe("ca thường", () => {
    it.todo("ngày 2026-12-01 có ba dòng 1.1.0: 200 khớp ScoreDaySchema, Hồi phục 75,7 dải green, Giấc ngủ 86,4, Strain 11,05, algoVersion '1.1.0'");
    it.todo("thành phần Hồi phục trả đủ bốn dòng hrv, resting_hr, sleep, respiration với baseline, z, trọng số, đóng góp đã lưu");
    it.todo("dòng recovery confidence full: calibration { stage 'full', daysCollected 14, daysRequired 14 }");
    it.todo("dòng recovery confidence provisional và 9 ngày có dữ liệu: calibration provisional 9/14");
    it.todo("ngày thiếu HRV có dòng recovery value null, confidence null, flags ['missing_hrv']: 200, Hồi phục null kèm cờ missing_hrv, Giấc ngủ và Strain vẫn có điểm");
    it.todo("ngày chưa có dòng scores, 3 ngày có sleeps hoặc daily_metrics: 200, stage 'learning', daysCollected 3, ba điểm null, algoVersion '1.1.0'");
  });

  describe("chọn phiên bản", () => {
    it.todo("có cả 1.0.0 và 1.1.0 (ALGO_VERSION) cho cùng ngày: trả dòng 1.1.0, algoVersion '1.1.0'");
    it.todo("chỉ có 1.0.0: trả dòng 1.0.0 và algoVersion '1.0.0' (điểm cũ vẫn xem được trong lúc tính lại)");
    it.todo("chỉ có 1.0.0 và 1.0.2: trả 1.0.2 (mới nhất theo semver)");
    it.todo("không trộn phiên bản: recovery chỉ có ở 1.0.0, sleep và strain ở 1.1.0 thì trả 1.1.0 với Hồi phục null");
  });

  describe("ca biên", () => {
    it.todo("daysCollected đếm ngày (không đếm dòng): một ngày có cả sleeps và daily_metrics chỉ tính 1");
    it.todo("daysCollected chỉ tính 28 ngày trước date, không tính chính ngày date và ngày sau đó");
    it.todo("20 ngày có dữ liệu nhưng chưa có dòng điểm: learning, daysCollected chặn ở 14");
    it.todo("Admin gọi chỉ nhận điểm của chính mình dù RLS cho Admin đọc mọi dòng");
    it.todo("ngày 2024-02-29 (năm nhuận) hợp lệ, trả learning nếu chưa có điểm");
  });

  describe("ca lỗi", () => {
    it.todo("'2026-13-01', '2026-02-30', '01-12-2026', '20261201' trả 400 VALIDATION_FAILED 'Dữ liệu gửi lên không hợp lệ.' kèm details[0] { path 'date', message 'Ngày phải có dạng YYYY-MM-DD và là ngày có thật, ví dụ 2026-12-01.' }");
    it.todo("không có phiên thì 401 UNAUTHENTICATED");
    it.todo("người dùng đang mustChangePassword thì 403 PASSWORD_CHANGE_REQUIRED");
    it.todo("components của dòng sai dạng (thiếu band) thì 500 INTERNAL, không trả điểm sai, không lộ chi tiết");
    it.todo("người A gọi ngày B có điểm: nhận learning của A, không thấy giá trị, thành phần hay tên buổi tập của B");
  });
});
