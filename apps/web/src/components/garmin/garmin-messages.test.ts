import { describe, it } from "vitest";

describe("GARMIN_ERROR_MESSAGES", () => {
  describe("ca thường", () => {
    it.todo("có đủ bốn mã của SourceErrorCode: INVALID_KEY, KEY_EXPIRED, RATE_LIMITED, UPSTREAM_UNAVAILABLE");
    it.todo("mỗi mã có title, description và ít nhất hai bước trong fix");
    it.todo("INVALID_KEY và KEY_EXPIRED có action 'reenter-key'; RATE_LIMITED và UPSTREAM_UNAVAILABLE có action 'retry-check'");
    it.todo("KEY_EXPIRED nói đồng bộ đã tạm dừng và dữ liệu đã đồng bộ vẫn giữ nguyên");
    it.todo("RATE_LIMITED và UPSTREAM_UNAVAILABLE nói key vẫn được giữ, không cần tạo key mới");
  });
  describe("lời văn", () => {
    it.todo("không có chấm than, không có mã lỗi thô như 'INVALID_KEY' hay '401' trong lời hiển thị");
    it.todo("các ý của INVALID_KEY khớp message của garminCheckInvalidKeyFixture (mở Garmin Connect, tạo key mới, dán lại toàn bộ key)");
  });
});

describe("formatBackfillProgress", () => {
  it.todo("12/28 cho 'Đang nạp lịch sử 12/28 ngày'");
  it.todo("0/28 cho 'Đang chuẩn bị nạp lịch sử 28 ngày'");
  it.todo("28/28 cho 'Đang nạp lịch sử 28/28 ngày'");
  it.todo("daysLoaded âm được kẹp về 0, vượt daysTotal được kẹp về daysTotal");
  it.todo("daysTotal 0 hoặc âm được coi là 1, không chia cho 0");
});

describe("backfillPercent", () => {
  it.todo("12/28 cho 42 (làm tròn xuống)");
  it.todo("0/28 cho 0 và 28/28 cho 100");
  it.todo("giá trị ngoài khoảng được kẹp trong 0…100");
});
