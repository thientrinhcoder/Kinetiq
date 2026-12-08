import { describe, it } from "vitest";

describe("OpenAPI sinh từ schema Zod", () => {
  it.todo("có path GET /api/health và POST /api/sync với schema từ @kinetiq/contracts");
  it.todo("components.schemas có ApiError, HealthResponse, SyncRequest, SyncRun");
  it.todo("POST /api/sync khai báo phản hồi 400 và 429 dùng ApiError");
  it.todo("GET /api/me trả 200 MeResponse và 401 AuthApiError; components.schemas có SessionUser, MeResponse, AuthApiError");
  it.todo("biên: sinh hai lần cho cùng nội dung (ổn định để commit openapi.json)");
  it.todo("lỗi: build hỏng khi schema không chuyển được sang OpenAPI");
});

describe("OpenAPI: auth", () => {
  it.todo("có POST /api/auth/sign-in/email với 401, 403, 423 dùng AuthApiError");
  it.todo("có POST /api/me/password nhận ChangePasswordRequest, trả 204, 400 và 401");
  it.todo("có POST /api/admin/users/reset-password nhận AdminResetPasswordRequest, trả 204, 400, 401, 403, 404");
  it.todo("securitySchemes có cookie kinetiq.session_token và bearer; GET /api/health không yêu cầu bảo mật");
});

describe("OpenAPI: đồng bộ", () => {
  it.todo("POST /api/sync khai báo 202 SyncRun, 409, 429 là union SyncCooldownError | ApiError kèm header Retry-After, 500");
  it.todo("có GET /api/sync/status trả 200 SyncStatus và GET /api/sync/{runId} trả 200 SyncRun, 404 ApiError");
  it.todo("components.schemas có SyncStatus và SyncCooldownError");
});
