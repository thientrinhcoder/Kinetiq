import { describe, it } from "vitest";

describe("loadScoreDay", () => {
  describe("ca thường", () => {
    it.todo("trả ScoreDay khớp ScoreDaySchema, mang đúng date truyền vào ('2026-12-03'), algoVersion '1.1.0'");
    it.todo("không truyền mẫu thì trả mẫu 'du' (Hồi phục 75,7, Giấc ngủ 86,4, Strain 11,05)");
    it.todo("mẫu 'thap' trả Hồi phục 14,7; 'dang-hoc' trả calibration learning 5/14 và Hồi phục null");
    it.todo("mẫu 'thieu-hrv' trả Hồi phục null kèm cờ missing_hrv, Giấc ngủ và Strain vẫn có điểm");
    it.todo("mẫu 'tran-an-toan' trả Hồi phục 40, cap 40, cờ cap_illness_signs và Strain mục tiêu có trần 8");
  });

  describe("ca biên và lỗi", () => {
    it.todo("không sửa fixture dùng chung: gọi hai lần với hai ngày khác nhau, fixture gốc vẫn giữ date '2026-12-01'");
    it.todo("không gọi fetch hay API nào khi còn dùng dữ liệu mẫu");
    it.todo("giữ chữ ký loadScoreDay(date): Promise<ScoreDay> để đổi sang GET /api/scores/:date không phải sửa trang");
  });
});
