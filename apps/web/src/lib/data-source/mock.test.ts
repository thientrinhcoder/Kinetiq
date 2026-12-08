import { describe, it } from "vitest";

describe("createMockDataSource", () => {
  it.todo("ready: getToday trả todayReadyFixture (Hồi phục 72, cập nhật 14:02)");
  it.todo("learning: getToday trả todayLearningFixture, đang học 5/14 ngày, Hồi phục null");
  it.todo("getHealth trả healthOkFixture");
  it.todo("requestSync trả syncQueuedFixture; kịch bản sync-failed trả syncFailedFixture");
  it.todo("rate-limited: mọi hàm ném ApiClientError rate_limited, retryAfterSec 120, thông điệp từ rateLimitedErrorFixture");
  it.todo("unauthorized: ném kind unauthorized");
  it.todo("offline: ném kind network");
  it.todo("delayMs > 0 chờ đúng thời gian trước khi trả; mặc định 0 trả ngay");
  it.todo("trả bản sao, sửa kết quả không làm hỏng fixture dùng chung");
  it.todo("không gọi fetch trong bất kỳ kịch bản nào");
});

describe("createMockDataSource Garmin", () => {
  describe("ca thường", () => {
    it.todo("ready, learning, sync-failed: getGarminConnection trả garminActiveFixture (đã kết nối, nạp xong 28/28)");
    it.todo("garmin-not-connected: trả garminNotConnectedFixture");
    it.todo("garmin-backfilling: lần đọc đầu trả 12/28 ngày; sau mỗi 3 giây nạp thêm 4 ngày tới 28 thì status done và có lastSyncedAt");
    it.todo("garmin-needs-reauth: trả needs_reauth, errorCode KEY_EXPIRED, lastSyncedAt 22:00:38 07/12/2026");
    it.todo("garmin-invalid: trả status invalid, errorCode INVALID_KEY");
    it.todo("connectGarmin với key hợp lệ (không khớp tiền tố mẫu) trả ok true, connection active, nạp lịch sử pending 0/28");
    it.todo("connectGarmin chờ ít nhất MOCK_GARMIN_CHECK_MS (1,2 giây) để thấy màn Đang kiểm tra");
    it.todo("checkGarminConnection khi active trả ok true và cập nhật lastCheckedAt");
    it.todo("disconnectGarmin đưa kết nối về not_connected; getGarminConnection sau đó trả not_connected");
    it.todo("trạng thái kết nối giữ ở mức module theo kịch bản: hai nguồn mock cùng kịch bản thấy cùng kết nối");
  });
  describe("ca biên", () => {
    it.todo("tiền tố so không phân biệt hoa thường và bỏ khoảng trắng đầu: '  SAI-…' vẫn là key sai");
    it.todo("connectGarmin khi đang needs_reauth với key hợp lệ: về active, giữ lastSyncedAt cũ, nạp lịch sử 0/28");
    it.todo("checkGarminConnection khi unverified (sau RATE_LIMITED hoặc UPSTREAM_UNAVAILABLE) trả ok true: Garmin đã hết bận");
    it.todo("nạp lịch sử không vượt 28/28 dù đọc sau rất lâu; lastSyncedAt chốt một lần, không đổi theo mỗi lần đọc");
    it.todo("trả bản sao, sửa kết quả không làm hỏng fixture hay trạng thái giả lập");
  });
  describe("ca lỗi", () => {
    it.todo("key bắt đầu 'sai' trả ok false, INVALID_KEY, message của garminCheckInvalidKeyFixture, connection invalid");
    it.todo("key bắt đầu 'ban' trả ok false, UPSTREAM_UNAVAILABLE, connection unverified kèm errorCode");
    it.todo("key bắt đầu 'gioi-han' trả ok false, RATE_LIMITED, retryAfterSec 120");
    it.todo("key bắt đầu 'loi' ném ApiClientError kind http status 500, không đổi trạng thái kết nối");
    it.todo("checkGarminConnection khi not_connected ném ApiClientError http 404 'Bạn chưa kết nối Garmin.'");
    it.todo("checkGarminConnection khi invalid trả INVALID_KEY; khi needs_reauth trả KEY_EXPIRED");
    it.todo("kịch bản rate-limited, unauthorized, offline: mọi hàm Garmin ném lỗi như các hàm khác");
    it.todo("mọi kết quả kiểm tra qua ConnectionCheckResultSchema (errorCode và message có khi và chỉ khi ok = false)");
  });
});
