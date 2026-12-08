import { describe, it } from "vitest";

describe("GarminConnectResult (màn 4)", () => {
  describe("backfilling", () => {
    it.todo("12/28: tiêu đề 'Đã kết nối Garmin', chữ 'Đang nạp lịch sử 12/28 ngày', nút 'Về Hôm nay'");
    it.todo("thanh progressbar có aria-valuenow=12, aria-valuemax=28, aria-valuetext='12 trên 28 ngày', rộng 42%");
    it.todo("0/28: chữ 'Đang chuẩn bị nạp lịch sử 28 ngày', thanh rỗng");
    it.todo("tiêu đề nằm trong role='status' để được đọc khi màn đổi");
  });
  describe("connected", () => {
    it.todo("lastSyncedAt '2026-12-08T22:00:41+07:00' hiện 'Đồng bộ lần cuối 22:00, 08/12/2026'");
    it.todo("lastSyncedAt null hiện 'Chưa có lần đồng bộ nào'");
    it.todo("có nút 'Về Hôm nay' gọi onDone và nút ghost 'Đổi key' gọi onReenterKey");
  });
  describe("backfill-failed", () => {
    it.todo("tiêu đề 'Đã kết nối, lịch sử chưa nạp xong' biểu tượng tam giác màu recovery-fair");
    it.todo("chữ 'Đã nạp 12/28 ngày', thanh màu recovery-fair, nói Kinetiq tự nạp tiếp và không cần nhập lại key");
  });
  describe("error", () => {
    it.todo("INVALID_KEY: role='alert', tiêu đề 'Garmin không nhận key này', mục 'Cách khắc phục' có ba bước đánh số");
    it.todo("INVALID_KEY: nút chính 'Nhập lại key' gọi onReenterKey, liên kết 'Mở Garmin Connect'");
    it.todo("KEY_EXPIRED: tiêu đề 'Key Garmin đã hết hạn', nút chính 'Nhập key mới'");
    it.todo("KEY_EXPIRED kèm lastSyncedAt '2026-12-07T22:00:38+07:00': 'Đồng bộ thành công lần cuối 22:00, 07/12/2026. Dữ liệu tới lúc đó vẫn giữ nguyên.'");
    it.todo("RATE_LIMITED: nút chính 'Kiểm tra lại' gọi onRetryCheck, nút ghost 'Nhập key khác' gọi onReenterKey");
    it.todo("UPSTREAM_UNAVAILABLE: tiêu đề 'Chưa kết nối được tới Garmin', nút chính 'Kiểm tra lại'");
    it.todo("lastSyncedAt null thì không hiện dòng lần đồng bộ cuối");
  });
  describe("trợ năng", () => {
    it.todo("mỗi tone có biểu tượng riêng (dấu tích, tam giác, chấm than) và chữ; màu không là tín hiệu duy nhất");
    it.todo("headingLevel=2 thì 'Cách khắc phục' là h3; headingLevel=1 thì là h2");
    it.todo("thanh tiến độ đổi độ dài có motion-reduce:transition-none");
    it.todo("mọi nút cao ≥ 44px; không cuộn ngang ở 402×874 và 430×932");
  });
});

describe("formatSyncMoment", () => {
  it.todo("'2026-12-08T15:00:41Z' cho '22:00, 08/12/2026' theo giờ Việt Nam");
  it.todo("'2026-12-08T17:30:00Z' sang ngày mới '00:30, 09/12/2026'");
});
