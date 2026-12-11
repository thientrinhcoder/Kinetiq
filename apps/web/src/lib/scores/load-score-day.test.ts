import { describe, it } from "vitest";

describe("loadScoreDay", () => {
  describe("ca thường", () => {
    it.todo("chế độ api, không có mẫu: gọi GET /api/scores/2026-12-01 đúng một lần và trả ScoreDay của API (algoVersion '1.1.0', Hồi phục 75,7)");
    it.todo("chuyển tiếp cookie phiên kinetiq.session_token của yêu cầu hiện tại sang API; không có cookie thì không gửi header cookie");
    it.todo("API trả ngày chưa có điểm: calibration learning 3/14, ba điểm null, trang không lỗi");
    it.todo("có mẫu 'thap' thì trả Hồi phục 14,7 mang đúng date '2026-12-03' và không gọi API");
    it.todo("mẫu 'thieu-hrv' trả Hồi phục null kèm cờ missing_hrv; 'tran-an-toan' trả Hồi phục 40, cap 40 và Strain mục tiêu có trần 8");
    it.todo("chế độ mock không có mẫu: trả mẫu 'du' (Hồi phục 75,7, Giấc ngủ 86,4, Strain 11,05) và không gọi API");
  });

  describe("ca biên", () => {
    it.todo("không sửa fixture dùng chung: gọi hai lần với hai ngày khác nhau, fixture gốc vẫn giữ date '2026-12-01'");
    it.todo("date có ký tự lạ được mã hoá trong đường dẫn (encodeURIComponent), không đổi sang path khác");
  });

  describe("ca lỗi", () => {
    it.todo("API trả 401: ném ApiClientError kind 'unauthorized', userMessage 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'");
    it.todo("mất mạng hoặc API tắt: ném ApiClientError kind 'network', userMessage 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'");
    it.todo("API trả 400 VALIDATION_FAILED: ném ApiClientError kind 'http' mang thông điệp tiếng Việt của máy chủ");
    it.todo("API trả thân lệch ScoreDaySchema (algoVersion 'v1'): ném ApiClientError kind 'contract'");
  });
});
