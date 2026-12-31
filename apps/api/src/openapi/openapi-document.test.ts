import { describe, expect, it } from "vitest";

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
  it.todo("có POST /api/admin/users/{id}/invite trả IssueInviteResponse 201, 400, 401, 403, 404");
  it.todo("có POST /api/auth/invite/accept nhận AcceptInviteRequest, trả AcceptInviteResponse 200 và 410 INVITE_INVALID");
  it.todo("không còn POST /api/admin/users/reset-password; CreateMemberRequest không có temporaryPassword");
  it.todo("có GET /api/admin/users trả 200 ListMembersResponse, 401, 403");
  it.todo("có POST /api/admin/users nhận CreateMemberRequest, trả 201 CreateMemberResponse, 400, 401, 403, 409 dùng AuthApiError");
  it.todo("components.schemas có MemberSummary, CreateMemberRequest, CreateMemberResponse, ListMembersResponse; AuthErrorCode có EMAIL_TAKEN");
  it.todo("không có path /api/auth/admin/* trong tài liệu");
  it.todo("securitySchemes có cookie kinetiq.session_token và bearer; GET /api/health không yêu cầu bảo mật");
});

describe("OpenAPI: kết nối Garmin", () => {
  it.todo("có GET, PUT, DELETE /api/sources/garmin và POST /api/sources/garmin/check, đều yêu cầu phiên");
  it.todo("components.schemas có SourceConnection, ConnectionCheckResult, GarminConnectRequest, SourceErrorCode với needs_reauth và KEY_EXPIRED");
  it.todo("PUT khai báo 200 ConnectionCheckResult và 400 ApiError; POST check khai báo 404 ApiError");
  it.todo("ConnectionCheckResult có retryAfterSec số nguyên ≥ 1 hoặc null");
});

describe("OpenAPI: đồng bộ", () => {
  it.todo("POST /api/sync khai báo 202 SyncRun, 409, 429 là union SyncCooldownError | ApiError kèm header Retry-After, 500");
  it.todo("có GET /api/sync/status trả 200 SyncStatus và GET /api/sync/{runId} trả 200 SyncRun, 404 ApiError");
  it.todo("components.schemas có SyncStatus và SyncCooldownError");
});

describe("OpenAPI: hồ sơ", () => {
  it.todo("có GET và PUT /api/me/profile, đều yêu cầu phiên; GET trả 200 Profile, PUT nhận UpdateProfileRequest và trả 200 Profile");
  it.todo("PUT khai báo 400 ApiError; cả hai khai báo 401 UNAUTHENTICATED và 403 PASSWORD_CHANGE_REQUIRED");
  it.todo("components.schemas có Profile, Sex, UpdateProfileRequest; Sex gồm male, female, unspecified");
  it.todo("biên: Profile.sleepNeedBaseMin có minimum 390, maximum 570 và cho phép null");
});

describe("OpenAPI: điểm", () => {
  it.todo("có GET /api/scores/{date} yêu cầu phiên, tham số đường dẫn date, trả 200 ScoreDay");
  it.todo("khai báo 400 ApiError (VALIDATION_FAILED), 401 UNAUTHENTICATED, 403 PASSWORD_CHANGE_REQUIRED, 429");
  it.todo("components.schemas có ScoreDay, RecoveryScoreDetail, SleepScoreDetail, StrainScoreDetail, ScoreCalibration, ScoreFlag");
  it.todo("biên: không xuất schema lưu Stored…Components (chỉ dùng nội bộ giữa worker và API)");
});

describe("OpenAPI: kết quả xét nghiệm", () => {
  it.todo("có GET, POST /api/me/lab-results và PATCH, DELETE /api/me/lab-results/{id}, đều yêu cầu phiên");
  it.todo("GET trả 200 LabResultListResponse; POST nhận CreateLabResultsRequest và trả 201 LabResultListResponse");
  it.todo("PATCH nhận UpdateLabResultRequest, trả 200 LabResult; PATCH và DELETE khai báo 404 ApiError; DELETE trả 204");
  it.todo("components.schemas có LabResult, LabAnalyte với đủ 13 mã, LabResultSource, CreateLabResultItem");
});

describe("OpenAPI: nhật ký", () => {
  it("có đủ 14 route /api/me/journal/*, đều yêu cầu phiên", async () => {
    const { buildOpenApiDocument } = await import("./openapi-document.js");
    const paths = buildOpenApiDocument().paths ?? {};
    const operations = Object.entries(paths)
      .filter(([path]) => path.startsWith("/api/me/journal"))
      .flatMap(([path, item]) =>
        Object.entries(item as Record<string, { security?: unknown[] }>).map(([method, op]) => ({ route: `${method.toUpperCase()} ${path}`, op })),
      );
    expect(operations.map((o) => o.route).sort()).toEqual(
      [
        "GET /api/me/journal/items",
        "POST /api/me/journal/items",
        "PUT /api/me/journal/items/order",
        "PATCH /api/me/journal/items/{id}",
        "DELETE /api/me/journal/items/{id}",
        "GET /api/me/journal/settings",
        "PUT /api/me/journal/settings",
        "GET /api/me/journal/prompt",
        "GET /api/me/journal/days",
        "GET /api/me/journal/days/{date}",
        "PUT /api/me/journal/days/{date}",
        "POST /api/me/journal/days/{date}/skip",
        "GET /api/me/journal/days/{date}/suggestion",
        "GET /api/me/journal/habit-impacts",
      ].sort(),
    );
    for (const { op } of operations) expect(op.security?.length).toBeGreaterThan(0);
  });

  it("liều có minimum 0,01 và multipleOf 0,01", async () => {
    const { buildOpenApiDocument } = await import("./openapi-document.js");
    const schemas = buildOpenApiDocument().components?.schemas ?? {};
    const entry = schemas.JournalEntryInput as { properties: { amount: unknown } };
    expect(JSON.stringify(entry.properties.amount)).toContain('"multipleOf":0.01');
    expect(JSON.stringify(entry.properties.amount)).toContain('"minimum":0.01');
  });
});

describe("OpenAPI: lời khuyên và hồ sơ an toàn", () => {
  it("có GET và PUT /api/me/agent-profile, đều yêu cầu phiên, PUT khai báo 400", async () => {
    const { buildOpenApiDocument } = await import("./openapi-document.js");
    const item = (buildOpenApiDocument().paths ?? {})["/api/me/agent-profile"] as Record<string, { security?: unknown[]; responses?: object }>;
    expect(Object.keys(item).sort()).toEqual(["get", "put"]);
    for (const op of Object.values(item)) expect(op.security?.length).toBeGreaterThan(0);
    expect(Object.keys(item.put!.responses ?? {})).toContain("400");
  });

  it("GET /api/today có tham số query window với morning, training, evening", async () => {
    const { buildOpenApiDocument } = await import("./openapi-document.js");
    const get = ((buildOpenApiDocument().paths ?? {})["/api/today"] as { get: { parameters?: Array<{ name: string; in: string; schema?: { enum?: string[] } }> } }).get;
    const window = get.parameters?.find((p) => p.name === "window" && p.in === "query");
    expect(window?.schema?.enum).toEqual(["morning", "training", "evening"]);
  });

  it.todo("components.schemas có DayAdvice, AdviceSection, EveningSummary, AgentProfile, PutAgentProfileRequest");
});

describe("OpenAPI: trợ lý AI", () => {
  it.todo("có settings, key (PUT, PATCH, DELETE), consent, profile, memories dưới /api/me/ai, đều yêu cầu phiên");
  it.todo("PUT và PATCH key khai báo 422, 429, 503; ErrorCode có đủ mười mã AI_*");
  it.todo("không schema phản hồi nào có trường apiKey");
});
