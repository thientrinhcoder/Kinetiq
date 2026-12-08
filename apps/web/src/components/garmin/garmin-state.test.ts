import { describe, it } from "vitest";

describe("toGarminScreen", () => {
  describe("ca thường", () => {
    it.todo("garminNotConnectedFixture (not_connected) cho màn 'guide'");
    it.todo("unverified không có errorCode cho màn 'checking'");
    it.todo("garminBackfillingFixture (active, running 12/28) cho kết quả 'backfilling' 12/28");
    it.todo("active với historyBackfill 'pending' 0/28 cũng cho 'backfilling'");
    it.todo("garminActiveFixture (active, done) cho 'connected' kèm lastSyncedAt '2026-12-08T22:00:41+07:00'");
    it.todo("active với historyBackfill 'failed' 12/28 cho 'backfill-failed' 12/28");
  });
  describe("lỗi", () => {
    it.todo("invalid cho lỗi INVALID_KEY; invalid không kèm errorCode vẫn mặc định INVALID_KEY");
    it.todo("garminNeedsReauthFixture (needs_reauth) cho lỗi KEY_EXPIRED kèm lastSyncedAt '2026-12-07T22:00:38+07:00'");
    it.todo("needs_reauth không kèm errorCode mặc định KEY_EXPIRED");
    it.todo("unverified kèm RATE_LIMITED hoặc UPSTREAM_UNAVAILABLE cho kết quả lỗi đúng mã, không kẹt ở 'checking'");
  });
  describe("biên", () => {
    it.todo("active với historyBackfill null cho 'connected' (kết nối cũ trước khi có nạp lịch sử)");
    it.todo("active, chưa đồng bộ lần nào (lastSyncedAt null, backfill done) cho 'connected' với lastSyncedAt null");
  });
});

describe("screenFromCheckResult", () => {
  it.todo("garminCheckOkFixture cho 'backfilling' 12/28 theo connection");
  it.todo("garminCheckInvalidKeyFixture cho lỗi INVALID_KEY");
  it.todo("ok = false với RATE_LIMITED mà connection vẫn active thì vẫn ra lỗi RATE_LIMITED");
  it.todo("không bao giờ đọc hay trả apiKey: kết quả chỉ chứa trường của SourceConnection");
});
