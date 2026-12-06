import { describe, it } from "vitest";

describe("OpenAPI sinh từ schema Zod", () => {
  it.todo("có path GET /api/health và POST /api/sync với schema từ @kinetiq/contracts");
  it.todo("components.schemas có ApiError, HealthResponse, SyncRequest, SyncRun");
  it.todo("POST /api/sync khai báo phản hồi 400 và 429 dùng ApiError");
  it.todo("GET /api/me trả 200 MeResponse và 401 AuthApiError; components.schemas có SessionUser, MeResponse, AuthApiError");
  it.todo("biên: sinh hai lần cho cùng nội dung (ổn định để commit openapi.json)");
  it.todo("lỗi: build hỏng khi schema không chuyển được sang OpenAPI");
});
