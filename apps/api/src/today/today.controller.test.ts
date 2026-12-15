import { describe, it } from "vitest";

describe("today: GET /api/today", () => {
  describe("ca thường", () => {
    it.todo("?date=2026-12-10 của người có 90 ngày dữ liệu: 200, thân khớp TodayResponseSchema, date '2026-12-10'");
    it.todo("không có query date: 200, date là hôm nay giờ Việt Nam");
    it.todo("ngày chưa có dữ liệu: 200, ba điểm null, calibration learning");
    it.todo("đọc một transaction mang ngữ cảnh RLS của phiên (UserContextService.run)");
  });

  describe("lỗi", () => {
    it.todo("?date=2026-12-12 (ngày mai): 400 VALIDATION_FAILED, details[0].path 'date', câu tiếng Việt");
    it.todo("?date=abc và ?date=2026-02-30: 400 VALIDATION_FAILED với câu YYYY-MM-DD");
    it.todo("chưa đăng nhập: 401 UNAUTHENTICATED");
    it.todo("đang dùng mật khẩu tạm: 403 PASSWORD_CHANGE_REQUIRED");
    it.todo("vượt giới hạn tần suất: 429 RATE_LIMITED");
  });

  describe("cách ly", () => {
    it.todo("người A có dữ liệu, người B không: B nhận điểm null, không thấy hoạt động hay chỉ số của A");
    it.todo("Admin gọi chỉ nhận dữ liệu của chính Admin dù RLS cho phép đọc mọi dòng");
    it.todo("route không nhận userId từ query hay body");
  });

  describe("lời khuyên theo khung giờ", () => {
    it.todo("lúc 07:30 không có window: advice.window morning, 6 phần đúng thứ tự, mỗi phần có figures");
    it.todo("có bản sáng đã lưu: trả bản đã lưu, availableWindows là khung hiện tại");
    it.todo("window=training sau 16:00: một phần training, prescription.strainSoFar khớp Strain hiện tại");
    it.todo("window=evening sau 21:00: summary đủ trường, sections rỗng");
    it.todo("lỗi: window=evening lúc 08:00 thì 400 VALIDATION_FAILED, details[0].path 'window', câu tiếng Việt");
    it.todo("ngày hôm qua: chỉ có evening");
    it.todo("dựng lời khuyên lỗi: advice null, phần còn lại của màn Hôm nay vẫn 200");
  });
});
