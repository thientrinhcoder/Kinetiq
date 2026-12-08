import { describe, it } from "vitest";

describe("SourceConnectionService.get", () => {
  it.todo("chưa có kết nối thì trả status not_connected, lastCheckedAt, lastSyncedAt, errorCode, historyBackfill đều null");
  it.todo("kết nối active trả lastCheckedAt dạng ISO và lastSyncedAt của lần đồng bộ thành công gần nhất");
  it.todo("kết nối needs_reauth trả errorCode KEY_EXPIRED để giao diện hiện cảnh báo nhập lại key");
  it.todo("kết quả khớp SourceConnectionSchema và không có trường nào chứa key, bản mã hay IV");
  it.todo("biên: Admin gọi chỉ thấy kết nối của chính mình dù RLS cho Admin đọc mọi dòng");
  it.todo("historyBackfill luôn null ở luồng này");
});

describe("SourceConnectionService.connect", () => {
  it.todo("lưu key mã hoá, kiểm tra với adapter lấy từ registry.get(\"garmin\"), trả ok true và connection active");
  it.todo("key bị Garmin từ chối: ok false, errorCode INVALID_KEY, message tiếng Việt có cách khắc phục, status invalid");
  it.todo("dán key mới cho kết nối needs_reauth: kiểm tra với previouslyActive false, key sai ra INVALID_KEY chứ không KEY_EXPIRED");
  it.todo("Garmin trả 429 kèm Retry-After 120: errorCode RATE_LIMITED, retryAfterSec 120, status giữ unverified");
  it.todo("biên: 429 không kèm Retry-After thì retryAfterSec null");
  it.todo("biên: Retry-After 0,4 giây làm tròn lên 1 để khớp hợp đồng (≥ 1)");
  it.todo("Garmin trả 503 hay đứt kết nối: errorCode UPSTREAM_UNAVAILABLE, status giữ unverified, last_checked_at được ghi");
  it.todo("đổi adapter bằng registry.register(adapter, { replace: true }) không cần sửa service hay controller");
  it.todo("lỗi: registry chưa đăng ký nguồn thì ném UnknownSourceError, key đã lưu vẫn ở unverified");
});

describe("SourceConnectionService.check", () => {
  it.todo("chưa kết nối thì trả null, không gọi adapter");
  it.todo("kết nối active kiểm tra với previouslyActive true; Garmin trả 401 thì KEY_EXPIRED và status needs_reauth");
  it.todo("kết nối needs_reauth kiểm tra lại vẫn 401 thì giữ needs_reauth, errorCode KEY_EXPIRED");
  it.todo("kết nối invalid kiểm tra với previouslyActive false");
  it.todo("kiểm tra đạt sau lỗi trước đó: status active, errorCode về null");
  it.todo("lời gọi adapter nằm ngoài transaction: không giữ kết nối database trong lúc chờ Garmin");
  it.todo("biên: key được dán lại trong lúc đang kiểm thì kết quả cũ không ghi đè trạng thái của key mới");
  it.todo("biên: kết nối bị xoá trong lúc đang kiểm thì trả connection not_connected");
  it.todo("lỗi: key đã lưu không giải mã được (đổi KINETIQ_ENCRYPTION_KEY) thì ok false, INVALID_KEY, lời nhắc dán lại, status invalid, không gọi Garmin");
  it.todo("không ghi log nào, lỗi trả về không chứa key hay token");
});

describe("SourceConnectionService.disconnect", () => {
  it.todo("xoá kết nối của chính người gọi, trả true; GET sau đó trả not_connected");
  it.todo("biên: chưa kết nối thì trả false");
});

describe("nextStatus và wasPreviouslyActive", () => {
  it.todo("ok thì active; INVALID_KEY thì invalid; KEY_EXPIRED thì needs_reauth");
  it.todo("RATE_LIMITED và UPSTREAM_UNAVAILABLE giữ trạng thái trước đó (unverified, active, invalid, needs_reauth)");
  it.todo("active và needs_reauth là từng chạy được; unverified và invalid thì không");
});
