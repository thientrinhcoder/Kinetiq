import { describe, it } from "vitest";

describe("createApiDataSource", () => {
  it.todo("getHealth gọi endpoint health qua client");
  it.todo("getToday gọi endpoint today, truyền date vào query khi có");
  it.todo("requestSync mặc định gửi { source: 'garmin' }");
  it.todo("requestSync nhận 429 SyncCooldownError ném ApiClientError rate_limited với retryAfterSec 252 từ thân");
  it.todo("getSyncStatus gọi GET /api/sync/status, trả SyncStatus");
  it.todo("getSyncRun gọi GET /api/sync/<runId> với đúng runId truyền vào, trả SyncRun");
  it.todo("getSyncRun 404 ném ApiClientError kind http status 404");
  it.todo("lỗi ApiClientError từ client được ném nguyên trạng cho màn hình");
});

describe("getDataSource", () => {
  it.todo("chế độ mock trả nguồn mẫu theo kịch bản truyền vào");
  it.todo("chế độ api trả nguồn gọi API, bỏ qua kịch bản");
});

describe("createApiDataSource Garmin", () => {
  it.todo("getGarminConnection gọi GET /api/sources/garmin, trả SourceConnection không chứa key");
  it.todo("connectGarmin gửi PUT với thân { apiKey } đúng như truyền vào, trả ConnectionCheckResult");
  it.todo("connectGarmin nhận ok = false, errorCode INVALID_KEY ở HTTP 200 và trả kết quả, không ném lỗi");
  it.todo("connectGarmin nhận RATE_LIMITED kèm retryAfterSec 120 và giữ nguyên trường này");
  it.todo("checkGarminConnection gọi POST /api/sources/garmin/check không kèm thân");
  it.todo("disconnectGarmin gọi DELETE /api/sources/garmin, 204 thân rỗng trả undefined");
  it.todo("401 từ mọi hàm Garmin ném ApiClientError kind unauthorized; 500 ném kind http");
  it.todo("mất mạng khi PUT ném ApiClientError kind network; key không bị ghi vào thông điệp lỗi");
});

describe("createApiDataSource Chỉ số", () => {
  it.todo("getMetricsCatalog gọi GET /api/metrics/catalog, trả MetricCatalogResponse");
  it.todo("getMetricsScreen('sleep', { date }) gọi GET /api/metrics/sleep?date=2026-12-01, kiểu trả là SleepScreenResponse");
  it.todo("getMetricsScreen bỏ trống date thì không gửi query date");
  it.todo("getMetricTrend gửi metric, range dạng chuỗi '30' và end khi có; bỏ end khi không truyền");
  it.todo("getActivityDetail gọi GET /api/activities/<id> với id đã mã hoá");
  it.todo("phản hồi màn lệch hợp đồng (thiếu mã, mã unsupported có số) ném ApiClientError kind contract");
  it.todo("phản hồi chi tiết hoạt động có khoá toạ độ ném ApiClientError kind contract");
  it.todo("404 từ getActivityDetail ném ApiClientError kind http status 404");
});
