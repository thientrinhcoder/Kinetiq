import { describe, it } from "vitest";

describe("endpoints", () => {
  it.todo("health là GET /api/health, phản hồi HealthResponseSchema, không có thân yêu cầu");
  it.todo("sync là POST /api/sync, yêu cầu SyncRequestSchema, phản hồi SyncRunSchema");
  it.todo("today là GET /api/today, phản hồi TodayResponseSchema");
  it.todo("mọi path bắt đầu bằng /api/");
});
