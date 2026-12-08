import { describe, it } from "vitest";

describe("summarizeGarminConnection", () => {
  describe("ca thường", () => {
    it.todo("not_connected: chip 'Chưa kết nối' xám, dòng phụ 'Dán key Personal API để Kinetiq đọc dữ liệu từ đồng hồ.'");
    it.todo("active nạp xong: chip 'Đã kết nối' xanh, 'Đồng bộ lần cuối 22:00, 08/12/2026'");
    it.todo("active đang nạp 12/28: 'Đang nạp lịch sử 12/28 ngày'");
    it.todo("needs_reauth: chip đỏ 'Key đã hết hạn', 'Đồng bộ đang tạm dừng. Hãy nhập key Garmin mới.', needsAction true");
    it.todo("invalid: chip đỏ 'Key không hợp lệ', needsAction true");
  });
  describe("ca biên", () => {
    it.todo("active pending 0/28: 'Đang chuẩn bị nạp lịch sử 28 ngày'");
    it.todo("active, historyBackfill null, chưa đồng bộ lần nào: 'Chưa có lần đồng bộ nào'");
    it.todo("active, nạp lỗi 12/28: chip vàng 'Đã kết nối', 'Lịch sử chưa nạp xong, đã nạp 12/28 ngày'");
    it.todo("lastSyncedAt 23:30 UTC hiện theo giờ Việt Nam 06:30 ngày hôm sau");
  });
  describe("ca lỗi", () => {
    it.todo("unverified kèm RATE_LIMITED: chip vàng 'Chưa kiểm tra xong', dòng phụ 'Garmin đang tạm giới hạn lượt kiểm tra'");
    it.todo("unverified kèm UPSTREAM_UNAVAILABLE: 'Chưa kết nối được tới Garmin'");
    it.todo("unverified không mã lỗi: 'Đang kiểm tra', không coi là lỗi");
    it.todo("mọi chip có chữ và biểu tượng, màu không là tín hiệu duy nhất");
  });
});
