import { describe, it } from "vitest";

describe("sources: GET /api/sources/garmin", () => {
  it.todo("trả 200 với thân khớp SourceConnectionSchema; chưa kết nối thì status not_connected");
  it.todo("kết nối needs_reauth trả status needs_reauth, errorCode KEY_EXPIRED");
  it.todo("thân không bao giờ chứa key đã dán, bản mã hay IV");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
  it.todo("lỗi: người dùng đang mustChangePassword thì 403 PASSWORD_CHANGE_REQUIRED");
});

describe("sources: PUT /api/sources/garmin", () => {
  it.todo("key hợp lệ của máy chủ giả lập: 200, ok true, errorCode null, connection.status active");
  it.todo("key sai: 200 (không phải lỗi gọi), ok false, errorCode INVALID_KEY, message tiếng Việt");
  it.todo("biên: key có khoảng trắng hai đầu được cắt trước khi lưu và kiểm tra");
  it.todo("biên: key đúng 20 ký tự được nhận; 512 ký tự được nhận");
  it.todo("lỗi: key 19 ký tự trả 400 VALIDATION_FAILED, details path apiKey, lời \"Key quá ngắn…\"");
  it.todo("lỗi: key 513 ký tự trả 400 VALIDATION_FAILED, lời \"Key quá dài…\"");
  it.todo("lỗi: thiếu apiKey, apiKey là số hay JSON hỏng trả 400 VALIDATION_FAILED, lời lỗi không lặp lại giá trị gửi lên");
  it.todo("lỗi: không có phiên thì 401, không lưu gì");
});

describe("sources: POST /api/sources/garmin/check", () => {
  it.todo("đã kết nối: 200 với ConnectionCheckResult, checkedAt là giờ kiểm, connection.lastCheckedAt cùng giờ đó");
  it.todo("Garmin giả lập 429 kèm Retry-After 120: ok false, RATE_LIMITED, retryAfterSec 120");
  it.todo("Garmin giả lập 503: ok false, UPSTREAM_UNAVAILABLE, retryAfterSec null");
  it.todo("lỗi: chưa kết nối thì 404 NOT_FOUND theo khuôn lỗi chung, message đúng \"Bạn chưa kết nối Garmin.\"");
  it.todo("lỗi: không có phiên thì 401");
});

describe("sources: DELETE /api/sources/garmin", () => {
  it.todo("đã kết nối: 204 không có thân, dòng source_connections (key) của chính mình bị xoá");
  it.todo("giữ nguyên dữ liệu đã đồng bộ: raw_payloads, daily_metrics, sleeps, hr_samples, activities, sync_runs không bị xoá");
  it.todo("sau khi xoá, list_sync_targets() không còn trả người đó (đồng bộ dừng)");
  it.todo("biên: chưa kết nối vẫn 204 (gọi lặp lại an toàn)");
  it.todo("biên: không xoá kết nối của người khác dù thân hay query mang mã của họ");
  it.todo("lỗi: không có phiên thì 401");
});
