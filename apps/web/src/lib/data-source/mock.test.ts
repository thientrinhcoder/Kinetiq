import { describe, it } from "vitest";

describe("createMockDataSource", () => {
  it.todo("ready: getToday trả todayEnergyFixture (Hồi phục 72, Năng lượng 58 mức Ổn, cập nhật 16:12)");
  it.todo("kịch bản không có biến thể Hôm nay (sync-*, garmin-*) trả todayReadyFixture, cập nhật 14:02, không có thẻ Năng lượng");
  it.todo("learning: getToday trả todayEnergyCalibratingFixture, đang học 5/14 ngày, Hồi phục null, Năng lượng 50 đang hiệu chỉnh ngày đầu");
  it.todo("getHealth trả healthOkFixture");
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

describe("createMockDataSource đồng bộ", () => {
  describe("ca thường", () => {
    it.todo("ready: getSyncStatus lúc đầu chưa có lần chạy, lastSucceededAt 16:12 01/12/2026 (khớp updatedAt của getToday cùng kịch bản), không chờ");
    it.todo("requestSync trả lần chạy queued, runId UUID v4 hợp lệ, cooldownRemainingSec 300, nextAllowedAt = lúc bấm + 5 phút");
    it.todo("getSyncRun: queued trong 1 giây đầu, running tới giây thứ 4, rồi succeeded có finishedAt = lúc bấm + 4 giây");
    it.todo("sau khi succeeded: getSyncStatus có latestRun succeeded và lastSucceededAt = finishedAt của lần chạy");
    it.todo("sync-running: lúc mở đã có lần chạy theo lịch đang dở, không tính thời gian chờ (cooldownRemainingSec 0), tự xong sau vài giây");
    it.todo("sync-cooldown: requestSync ngay khi mở ném 429 retryAfterSec 252 (nút 'Thử lại sau 04:12')");
    it.todo("mọi SyncRun và SyncStatus trả về qua SyncRunSchema và SyncStatusSchema của hợp đồng");
  });
  describe("ca biên", () => {
    it.todo("bấm lại trong 5 phút ném ApiClientError rate_limited, status 429, code RATE_LIMITED, retryAfterSec = số giây còn lại (làm tròn lên)");
    it.todo("bấm lại sau đúng 5 phút được nhận lần chạy mới");
    it.todo("thời gian chờ tính từ lần bấm gần nhất, không từ lần chạy theo lịch");
    it.todo("trạng thái giữ ở mức module theo kịch bản: hai nguồn mock cùng kịch bản thấy cùng lần chạy và thời gian chờ");
    it.todo("trạng thái tính theo đồng hồ lúc trả (sau delayMs), không theo lúc gọi");
    it.todo("learning: lastSucceededAt lúc đầu là 07:15 01/12/2026, khớp updatedAt của getToday cùng kịch bản");
  });
  describe("ca lỗi", () => {
    it.todo("sync-failed: lần chạy kết thúc failed với errorMessage của syncFailedFixture, lastSucceededAt không đổi");
    it.todo("sync-stuck: lần chạy ở running mãi, finishedAt null");
    it.todo("getSyncRun với runId lạ ném ApiClientError http 404 'Không tìm thấy lần đồng bộ này.'");
    it.todo("rate-limited, unauthorized, offline: requestSync, getSyncStatus, getSyncRun ném lỗi như các hàm khác");
  });
});

describe("createMockDataSource Chỉ số", () => {
  describe("ca thường", () => {
    it.todo("getMetricsCatalog trả metricCatalogFixture, đủ mọi mã của METRIC_CATALOG");
    it.todo("ready: getMetricsScreen trả ca đầy đủ đúng màn, ví dụ 'sleep' có ngủ sâu 65 phút, 'body' có 8.432 bước");
    it.todo("learning: getMetricsScreen('recovery') trả điểm Hồi phục no_data, calibration learning 5/14");
    it.todo("cirqa-only: getMetricsScreen('fitness') có fitness.vo2max no_data; 'body' có cân nặng no_data");
    it.todo("no-data: mọi màn đủ mã, tất cả no_data hoặc unsupported");
    it.todo("stress-low-wear: getMetricsScreen('stress') có stressDay thiếu dữ liệu đeo (lowWear, phủ 48%), stress.self_* lấy từ chính ngày đó, nền Căng thẳng giữ như ca đầy đủ");
    it.todo("stress-low-wear: các màn khác như kịch bản ready; getToday trả todayReadyFixture");
    it.todo("getMetricTrend trả fixture khớp mã, cửa sổ và end, ví dụ hrv.night_avg 30 ngày có dải nền 48,6–60,1 ms quanh 54 ms");
    it.todo("getActivityDetail('act-20261201-0612') trả buổi chạy có route unsupported, không có toạ độ");
  });
  describe("ca biên", () => {
    it.todo("getMetricTrend không có fixture trả xu hướng no_data đúng mã, đúng số ngày, kết thúc ở end (mặc định 01/12/2026)");
    it.todo("no-data: getMetricTrend luôn trả no_data kể cả mã có fixture");
    it.todo("learning: recovery.score 90 ngày chỉ 5 ngày cuối có số, không có nền");
    it.todo("kịch bản không có biến thể Chỉ số (sync-running, garmin-*) dùng ca đầy đủ");
    it.todo("getMetricsScreen với date khác 01/12/2026 trả ca no_data mang đúng date được hỏi, updatedAt null");
    it.todo("ready: getMetricTrend recovery.score 90 ngày không trả ca đang học (chỉ kịch bản learning có)");
    it.todo("trả bản sao, sửa kết quả không làm hỏng fixture dùng chung");
  });
  describe("ca lỗi", () => {
    it.todo("getActivityDetail với mã lạ ném ApiClientError http 404 'Không tìm thấy hoạt động này.'");
    it.todo("getMetricTrend với mã không có xu hướng (zones.method) ném ApiClientError http 400 VALIDATION_FAILED");
    it.todo("rate-limited, unauthorized, offline: bốn hàm Chỉ số ném lỗi như các hàm khác");
  });
});
