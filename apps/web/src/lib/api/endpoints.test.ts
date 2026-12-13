import { describe, it } from "vitest";

describe("endpoints", () => {
  it.todo("health là GET /api/health, phản hồi HealthResponseSchema, không có thân yêu cầu");
  it.todo("sync là POST /api/sync, yêu cầu SyncRequestSchema, phản hồi SyncRunSchema");
  it.todo("today là GET /api/today, phản hồi TodayResponseSchema");
  it.todo("syncStatus là GET /api/sync/status, phản hồi SyncStatusSchema, không có thân yêu cầu");
  it.todo("syncRun(runId) là GET /api/sync/<runId>, phản hồi SyncRunSchema, không có thân yêu cầu");
  it.todo("syncRun mã hoá runId bằng encodeURIComponent: 'a/b' thành /api/sync/a%2Fb, không đổi sang path khác");
  it.todo("mọi path bắt đầu bằng /api/");
});

describe("endpoints Garmin", () => {
  it.todo("garminConnection là GET /api/sources/garmin, phản hồi SourceConnectionSchema, không có thân yêu cầu");
  it.todo("garminConnect là PUT /api/sources/garmin, yêu cầu GarminConnectRequestSchema { apiKey }, phản hồi ConnectionCheckResultSchema");
  it.todo("garminCheck là POST /api/sources/garmin/check, không có thân, phản hồi ConnectionCheckResultSchema");
  it.todo("garminDisconnect là DELETE /api/sources/garmin, phản hồi NoContentSchema");
  it.todo("NoContentSchema nhận thân rỗng (204) và trả undefined");
  it.todo("NoContentSchema nhận thân là một SourceConnection hợp lệ (not_connected) và vẫn trả undefined");
  it.todo("NoContentSchema từ chối thân khác, ví dụ { ok: true }, nên client ném ApiClientError kind contract");
  it.todo("ConnectionCheckResult ok = false vẫn qua schema ở HTTP 200, không bị coi là lỗi gọi");
});

describe("endpoints Chỉ số", () => {
  it.todo("metricsCatalog là GET /api/metrics/catalog, phản hồi MetricCatalogResponseSchema, không có thân yêu cầu");
  it.todo("metricsScreen(screen) là GET /api/metrics/<screen> với đúng schema phản hồi của màn đó, ví dụ 'stress' dùng StressScreenResponseSchema");
  it.todo("metricsTrend là GET /api/metrics/trend, phản hồi TrendResponseSchema; metric, range, end đi qua query");
  it.todo("activityDetail(id) là GET /api/activities/<id>, phản hồi ActivityDetailSchema; 'a/b' thành /api/activities/a%2Fb");
  it.todo("lỗi: metricsScreen nhận phản hồi của màn khác (screen lệch) thì schema từ chối");
});
