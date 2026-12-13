import {
  AcceptInviteRequestSchema,
  ActivityDetailSchema,
  AcceptInviteResponseSchema,
  ApiErrorSchema,
  AuthApiErrorSchema,
  ChangePasswordRequestSchema,
  ConnectionCheckResultSchema,
  GarminConnectRequestSchema,
  CreateLabResultsRequestSchema,
  CreateMemberRequestSchema,
  CreateMemberResponseSchema,
  ExtractLabResultsResponseSchema,
  HealthResponseSchema,
  IssueInviteResponseSchema,
  LabExtractStatusResponseSchema,
  LabResultListResponseSchema,
  LabResultSchema,
  ListMembersResponseSchema,
  MeResponseSchema,
  METRIC_SCREENS,
  MetricCatalogResponseSchema,
  MetricScreenResponseSchema,
  ProfileSchema,
  ReadinessDaySchema,
  ScoreDaySchema,
  SourceConnectionSchema,
  SyncCooldownErrorSchema,
  SyncRequestSchema,
  SyncRunSchema,
  TrainingStatusDaySchema,
  SyncStatusSchema,
  TodayResponseSchema,
  TREND_RANGES,
  TrendResponseSchema,
  UpdateLabResultRequestSchema,
  UpdateProfileRequestSchema,
} from "@kinetiq/contracts";
import { z } from "zod";
import { createDocument } from "zod-openapi";
import { API_VERSION } from "../config.js";

const json = <T>(schema: T) => ({ content: { "application/json": { schema } } });
const errorResponse = (description: string) => ({ description, ...json(ApiErrorSchema) });
const authErrorResponse = (description: string) => ({ description, ...json(AuthApiErrorSchema) });
const rateLimited = errorResponse("Vượt giới hạn tần suất (RATE_LIMITED), kèm header Retry-After");
const unauthenticated = authErrorResponse("Không có phiên hợp lệ (UNAUTHENTICATED)");
const passwordChangeRequired = authErrorResponse(
  "PASSWORD_CHANGE_REQUIRED (tài khoản cũ đang dùng mật khẩu tạm) hoặc PASSKEY_REQUIRED (thành viên chưa tạo passkey)",
);
/** Cookie `kinetiq.session_token` hoặc `Authorization: Bearer <token từ header set-auth-token>`. */
const sessionSecurity: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearerToken: [] }];

/** Thân `POST /api/auth/sign-in/email` của Better Auth (đường đăng nhập bằng mật khẩu). */
const SignInEmailRequestSchema = z
  .object({ email: z.string(), password: z.string(), rememberMe: z.boolean().optional() })
  .meta({ id: "SignInEmailRequest" });

/** Tài liệu OpenAPI sinh từ đúng các schema Zod mà API dùng để kiểm tra. */
export function buildOpenApiDocument(): ReturnType<typeof createDocument> {
  return createDocument({
    openapi: "3.1.0",
    info: { title: "Kinetiq API", version: API_VERSION },
    components: {
      securitySchemes: {
        sessionCookie: { type: "apiKey", in: "cookie", name: "kinetiq.session_token" },
        bearerToken: { type: "http", scheme: "bearer", description: "Token đã ký nhận ở header set-auth-token" },
      },
    },
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Kiểm tra dịch vụ còn sống (không cần đăng nhập)",
          responses: {
            "200": { description: "Dịch vụ hoạt động", ...json(HealthResponseSchema) },
            "429": rateLimited,
          },
        },
      },
      "/api/auth/sign-in/email": {
        post: {
          operationId: "signInEmail",
          summary: "Đăng nhập bằng email và mật khẩu (Better Auth); 5 lần sai trong 15 phút thì khoá 15 phút",
          requestBody: { required: true, ...json(SignInEmailRequestSchema) },
          responses: {
            "200": {
              description:
                "Đăng nhập được, kể cả bằng mật khẩu tạm (client đọc GET /api/me để biết mustChangePassword). Đặt cookie kinetiq.session_token và header set-auth-token (bearer).",
            },
            "401": authErrorResponse(
              "INVALID_CREDENTIALS, kèm details.attemptsRemaining sau mỗi lần sai mật khẩu; email lạ được đếm y hệt tài khoản thật",
            ),
            "403": authErrorResponse("FORBIDDEN: origin không tin cậy hoặc tài khoản bị cấm"),
            "423": authErrorResponse("ACCOUNT_LOCKED, kèm details.retryAfterSeconds và header Retry-After (giây)"),
          },
        },
      },
      "/api/me": {
        get: {
          operationId: "getMe",
          summary: "Người dùng của phiên hiện tại; vẫn trả 200 khi mustChangePassword hoặc thành viên chưa có passkey",
          security: sessionSecurity,
          responses: {
            "200": { description: "Phiên hợp lệ", ...json(MeResponseSchema) },
            "401": unauthenticated,
            "429": rateLimited,
          },
        },
      },
      "/api/me/password": {
        post: {
          operationId: "changePassword",
          summary: "Đổi mật khẩu của chính mình; thu hồi mọi phiên khác, xoá mustChangePassword",
          security: sessionSecurity,
          requestBody: { required: true, ...json(ChangePasswordRequestSchema) },
          responses: {
            "204": { description: "Đã đổi mật khẩu" },
            "400": {
              description:
                "WRONG_CURRENT_PASSWORD hoặc WEAK_PASSWORD (AuthApiError); VALIDATION_FAILED (ApiError) khi thiếu trường hoặc mật khẩu mới trùng mật khẩu hiện tại",
              content: { "application/json": { schema: z.union([AuthApiErrorSchema, ApiErrorSchema]) } },
            },
            "401": unauthenticated,
            "429": rateLimited,
          },
        },
      },
      "/api/me/profile": {
        get: {
          operationId: "getProfile",
          summary: "Hồ sơ cho công thức điểm của chính mình; chưa lưu thì trả mặc định (null, unspecified, null)",
          security: sessionSecurity,
          responses: {
            "200": { description: "Hồ sơ hiện tại", ...json(ProfileSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
        put: {
          operationId: "updateProfile",
          summary: "Cập nhật hồ sơ của chính mình (upsert); gửi trường nào đổi trường đó, null là xoá giá trị",
          security: sessionSecurity,
          requestBody: { required: true, ...json(UpdateProfileRequestSchema) },
          responses: {
            "200": { description: "Hồ sơ sau khi lưu", ...json(ProfileSchema) },
            "400": errorResponse("VALIDATION_FAILED: thân rỗng, không phải đối tượng hoặc trường ngoài miền giá trị"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
            "503": errorResponse("SERVICE_UNAVAILABLE: chưa xếp được job tính lại điểm; hồ sơ không đổi, thử lại sau"),
          },
        },
      },
      "/api/me/lab-results": {
        get: {
          operationId: "listLabResults",
          summary: "Kết quả xét nghiệm của chính mình, mới nhất trước (ngày khám giảm dần); outOfRange tính lúc đọc",
          security: sessionSecurity,
          responses: {
            "200": { description: "Danh sách kết quả; chưa có thì mảng rỗng", ...json(LabResultListResponseSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
        post: {
          operationId: "createLabResults",
          summary: "Thêm nhiều dòng của một lần khám trong một giao dịch (tối đa 40 dòng); một dòng sai thì không dòng nào được lưu",
          security: sessionSecurity,
          requestBody: { required: true, ...json(CreateLabResultsRequestSchema) },
          responses: {
            "201": { description: "Các dòng đã lưu", ...json(LabResultListResponseSchema) },
            "400": errorResponse("VALIDATION_FAILED: câu tiếng Việt theo từng trường, lỗi ở dòng nào thì có tiền tố \"Dòng N:\""),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/me/lab-results/extract": {
        post: {
          operationId: "extractLabResults",
          summary:
            "Đọc phiếu khám (ảnh JPEG, PNG, WebP tối đa 5 MB hoặc PDF tối đa 10 MB và 10 trang) bằng Claude; không lưu gì, tính một lượt trong ngày giờ Việt Nam",
          description:
            "Multipart: tệp ở trường `file`, trường `consent` phải là `true`. Lượt được tính ngay khi nhận tệp hợp lệ, trước khi gọi Claude; huỷ hay ngắt kết nối không hoàn lượt, Claude lỗi thì hoàn.",
          security: sessionSecurity,
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: z.object({
                  file: z.string().meta({ format: "binary", description: "Ảnh JPEG, PNG, WebP hoặc PDF" }),
                  consent: z.literal("true"),
                }),
              },
            },
          },
          responses: {
            "200": { description: "Các dòng đọc được kèm số lượt còn lại hôm nay", ...json(ExtractLabResultsResponseSchema) },
            "400": errorResponse("VALIDATION_FAILED: thiếu đồng ý hoặc tệp, sai định dạng, quá giới hạn, hoặc Claude không đọc được tệp; câu tiếng Việt"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": errorResponse("RATE_LIMITED: hết lượt đọc phiếu trong ngày (hoặc quá nhiều yêu cầu mỗi phút, kèm Retry-After)"),
            "503": errorResponse("FEATURE_DISABLED (chưa có khoá Claude API) hoặc SERVICE_UNAVAILABLE (Claude lỗi, quá 30 giây hoặc trả kết quả không dùng được; lượt được hoàn)"),
          },
        },
      },
      "/api/me/lab-results/extract/status": {
        get: {
          operationId: "getLabExtractStatus",
          summary: "Đọc phiếu khám có bật không và còn bao nhiêu lượt hôm nay; không tính lượt",
          security: sessionSecurity,
          responses: {
            "200": { description: "Trạng thái tính năng", ...json(LabExtractStatusResponseSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/me/lab-results/{id}": {
        patch: {
          operationId: "updateLabResult",
          summary: "Sửa một dòng kết quả của chính mình; gửi trường nào đổi trường đó, source không đổi được",
          security: sessionSecurity,
          requestParams: { path: z.object({ id: z.string() }) },
          requestBody: { required: true, ...json(UpdateLabResultRequestSchema) },
          responses: {
            "200": { description: "Dòng sau khi sửa", ...json(LabResultSchema) },
            "400": errorResponse("VALIDATION_FAILED: thân rỗng, trường ngoài miền giá trị hoặc dòng sau khi gộp vi phạm ràng buộc"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "404": errorResponse("NOT_FOUND: không có dòng này của người gọi (kể cả dòng của người khác)"),
            "429": rateLimited,
          },
        },
        delete: {
          operationId: "deleteLabResult",
          summary: "Xoá một dòng kết quả của chính mình",
          security: sessionSecurity,
          requestParams: { path: z.object({ id: z.string() }) },
          responses: {
            "204": { description: "Đã xoá" },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "404": errorResponse("NOT_FOUND: không có dòng này của người gọi (kể cả dòng của người khác)"),
            "429": rateLimited,
          },
        },
      },
      "/api/admin/users": {
        get: {
          operationId: "listMembers",
          summary: "Admin xem mọi tài khoản trong gia đình: Admin trước, rồi theo createdAt tăng dần",
          security: sessionSecurity,
          responses: {
            "200": { description: "Danh sách tài khoản", ...json(ListMembersResponseSchema) },
            "401": unauthenticated,
            "403": authErrorResponse("FORBIDDEN (không phải Admin) hoặc PASSWORD_CHANGE_REQUIRED"),
            "429": rateLimited,
          },
        },
        post: {
          operationId: "createMember",
          summary:
            "Admin thêm thành viên: luôn vai trò member, không mật khẩu, trả link mời dùng một lần (24 giờ); đường tạo tài khoản duy nhất qua HTTP",
          security: sessionSecurity,
          requestBody: { required: true, ...json(CreateMemberRequestSchema) },
          responses: {
            "201": { description: "Đã tạo tài khoản và link mời", ...json(CreateMemberResponseSchema) },
            "400": errorResponse(
              "VALIDATION_FAILED khi thiếu trường, email sai định dạng, họ tên rỗng hoặc dài hơn 80 ký tự, hay gửi trường lạ như role, password",
            ),
            "401": unauthenticated,
            "403": authErrorResponse("FORBIDDEN (không phải Admin) hoặc PASSWORD_CHANGE_REQUIRED"),
            "409": authErrorResponse("EMAIL_TAKEN: email đã có tài khoản (không phân biệt hoa thường)"),
            "429": rateLimited,
          },
        },
      },
      "/api/admin/users/{id}/invite": {
        post: {
          operationId: "issueMemberInvite",
          summary:
            "Admin cấp link mời mới cho thành viên: link cũ hết hiệu lực, mọi phiên của họ bị thu hồi, mật khẩu cũ bị xoá; passkey giữ nguyên",
          security: sessionSecurity,
          requestParams: { path: z.object({ id: z.string().min(1) }) },
          responses: {
            "201": { description: "Link mời mới", ...json(IssueInviteResponseSchema) },
            "400": authErrorResponse("CANNOT_INVITE_ADMIN"),
            "401": unauthenticated,
            "403": authErrorResponse("FORBIDDEN (không phải Admin) hoặc PASSWORD_CHANGE_REQUIRED"),
            "404": authErrorResponse("MEMBER_NOT_FOUND"),
            "429": rateLimited,
          },
        },
      },
      "/api/auth/invite/accept": {
        post: {
          operationId: "acceptInvite",
          summary:
            "Mở link mời (không cần phiên): đánh dấu link đã dùng, đặt cookie phiên và header set-auth-token; thành viên tạo passkey ngay sau đó",
          requestBody: { required: true, ...json(AcceptInviteRequestSchema) },
          responses: {
            "200": { description: "Đã vào bằng link mời", ...json(AcceptInviteResponseSchema) },
            "410": authErrorResponse("INVITE_INVALID: mã sai, hết hạn, đã dùng hoặc đã bị thay bằng link mới"),
            "429": rateLimited,
          },
        },
      },
      "/api/sources/garmin": {
        get: {
          operationId: "getGarminConnection",
          summary: "Kết nối Garmin của chính mình; không bao giờ chứa key. needs_reauth đi kèm errorCode KEY_EXPIRED",
          security: sessionSecurity,
          responses: {
            "200": { description: "Trạng thái kết nối (not_connected khi chưa dán key)", ...json(SourceConnectionSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
        put: {
          operationId: "connectGarmin",
          summary: "Dán key Personal API (thay key cũ): lưu mã hoá AES-256-GCM rồi kiểm tra ngay với Garmin",
          security: sessionSecurity,
          requestBody: { required: true, ...json(GarminConnectRequestSchema) },
          responses: {
            "200": {
              description: "Kết quả kiểm tra; key sai vẫn là 200 với ok = false và errorCode INVALID_KEY",
              ...json(ConnectionCheckResultSchema),
            },
            "400": errorResponse("Key quá ngắn, quá dài hoặc thiếu (VALIDATION_FAILED)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
        delete: {
          operationId: "disconnectGarmin",
          summary: "Ngắt kết nối Garmin: chỉ xoá key đã lưu (đồng bộ dừng), giữ dữ liệu đã đồng bộ; chưa kết nối cũng trả 204",
          security: sessionSecurity,
          responses: {
            "204": { description: "Đã xoá kết nối" },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/sources/garmin/check": {
        post: {
          operationId: "checkGarminConnection",
          summary: "Kiểm tra lại key đang lưu với Garmin và cập nhật trạng thái kết nối",
          security: sessionSecurity,
          responses: {
            "200": {
              description:
                "Kết quả kiểm tra; ok = false kèm errorCode (INVALID_KEY, KEY_EXPIRED, RATE_LIMITED kèm retryAfterSec, UPSTREAM_UNAVAILABLE) và lời tiếng Việt",
              ...json(ConnectionCheckResultSchema),
            },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "404": errorResponse("Chưa kết nối Garmin (NOT_FOUND)"),
            "429": rateLimited,
          },
        },
      },
      "/api/sync": {
        post: {
          operationId: "requestSync",
          summary: "Đồng bộ ngay: tạo lần đồng bộ thủ công (queued) và xếp job ưu tiên cao; giãn cách 5 phút mỗi người",
          security: sessionSecurity,
          requestBody: { required: true, ...json(SyncRequestSchema) },
          responses: {
            "202": { description: "Đã xếp hàng lần đồng bộ; hỏi GET /api/sync/{runId} hoặc /api/sync/status tới khi xong", ...json(SyncRunSchema) },
            "400": errorResponse("Đầu vào sai (VALIDATION_FAILED)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "409": errorResponse(
              "Chưa kết nối Garmin hoặc key không còn dùng được (VALIDATION_FAILED, details.path = source)",
            ),
            "429": {
              description:
                "RATE_LIMITED: lần đồng bộ thủ công trước chưa quá 5 phút (SyncCooldownError, header Retry-After bằng retryAfterSec), hoặc vượt giới hạn tần suất chung (ApiError)",
              headers: { "Retry-After": { description: "Số giây phải chờ", schema: { type: "integer" } } },
              content: { "application/json": { schema: z.union([SyncCooldownErrorSchema, ApiErrorSchema]) } },
            },
            "500": errorResponse("Chưa xếp được job vào hàng đợi (INTERNAL); không tính giãn cách"),
          },
        },
      },
      "/api/sync/status": {
        get: {
          operationId: "getSyncStatus",
          summary: "Trạng thái đồng bộ Garmin của người đang đăng nhập: lần chạy mới nhất, lần thành công gần nhất, giãn cách còn lại",
          security: sessionSecurity,
          responses: {
            "200": { description: "Trạng thái đồng bộ", ...json(SyncStatusSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/scores/{date}": {
        get: {
          operationId: "getScoreDay",
          summary:
            "Điểm Hồi phục, Giấc ngủ, Strain của chính mình trong một ngày kèm thành phần giải thích; đọc phiên bản công thức hiện hành nếu có, không thì phiên bản mới nhất đã có",
          security: sessionSecurity,
          requestParams: { path: z.object({ date: z.string().meta({ description: "Ngày YYYY-MM-DD theo giờ Việt Nam", example: "2026-12-01" }) }) },
          responses: {
            "200": {
              description:
                "Điểm của ngày, algoVersion là phiên bản đã đọc. Ngày chưa có điểm: calibration.stage = learning, ba điểm null, daysCollected là số ngày có dữ liệu trong 28 ngày trước (tối đa 14)",
              ...json(ScoreDaySchema),
            },
            "400": errorResponse("VALIDATION_FAILED: date không có dạng YYYY-MM-DD hoặc không phải ngày có thật (details.path = date)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/training-status/{date}": {
        get: {
          operationId: "getTrainingStatusDay",
          summary:
            "Trạng thái tập luyện của chính mình trong một ngày: nhãn hiển thị và nhãn thô, ACWR, tải 7 và 28 ngày, nguồn tải từng buổi, xu hướng VO2 max, HRV Status (Kinetiq ước tính từ tải tập, VO2 max và HRV)",
          security: sessionSecurity,
          requestParams: { path: z.object({ date: z.string().meta({ description: "Ngày YYYY-MM-DD theo giờ Việt Nam", example: "2026-12-08" }) }) },
          responses: {
            "200": {
              description:
                "Trạng thái tập luyện của ngày, algoVersion là phiên bản đã đọc. Ngày chưa có dòng điểm: kinetiq = null",
              ...json(TrainingStatusDaySchema),
            },
            "400": errorResponse("VALIDATION_FAILED: date không có dạng YYYY-MM-DD hoặc không phải ngày có thật (details.path = date)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/readiness/{date}": {
        get: {
          operationId: "getReadinessDay",
          summary:
            "Sẵn sàng tập của chính mình trong một ngày: điểm 0–100, dải, các thành phần đóng góp kèm trọng số đã chia lại, giờ hồi phục còn lại lúc thức dậy và các buổi tập còn hồi phục (Kinetiq ước tính, luôn kèm nhãn Tạm tính cho tới khi đủ dữ liệu cảm nhận năng lượng)",
          security: sessionSecurity,
          requestParams: { path: z.object({ date: z.string().meta({ description: "Ngày YYYY-MM-DD theo giờ Việt Nam", example: "2026-12-08" }) }) },
          responses: {
            "200": {
              description:
                "Sẵn sàng tập của ngày, algoVersion là phiên bản đã đọc. Ngày chưa có dòng điểm (thiếu Hồi phục hoặc dưới 4 thành phần): kinetiq = null",
              ...json(ReadinessDaySchema),
            },
            "400": errorResponse("VALIDATION_FAILED: date không có dạng YYYY-MM-DD hoặc không phải ngày có thật (details.path = date)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/today": {
        get: {
          operationId: "getToday",
          summary:
            "Màn Hôm nay của chính mình trong một request: ba điểm đã làm tròn kèm cờ lý do, khuyến nghị, bốn ô chỉ số, hoạt động, trạng thái hiệu chỉnh và thời điểm cập nhật",
          security: sessionSecurity,
          requestParams: {
            query: z.object({
              date: z
                .string()
                .optional()
                .meta({ description: "Ngày YYYY-MM-DD theo giờ Việt Nam; bỏ trống là hôm nay", example: "2026-12-11" }),
            }),
          },
          responses: {
            "200": {
              description:
                "Tóm tắt ngày. Ngày chưa có dữ liệu: ba điểm null, calibration.stage = learning, khuyến nghị insufficient_data",
              ...json(TodayResponseSchema),
            },
            "400": errorResponse("VALIDATION_FAILED: date sai dạng, không phải ngày có thật hoặc ở tương lai (details.path = date)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/metrics/catalog": {
        get: {
          operationId: "getMetricCatalog",
          summary: "Danh mục chỉ số dùng chung cho giao diện và trợ lý: mã, tên tiếng Việt, đơn vị, nguồn, màn, mức hỗ trợ, có xu hướng hay không",
          security: sessionSecurity,
          responses: {
            "200": { description: "Danh mục chỉ số", ...json(MetricCatalogResponseSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/metrics/trend": {
        get: {
          operationId: "getMetricTrend",
          summary: "Xu hướng 7, 30 hoặc 90 ngày của một chỉ số của chính mình; ngày thiếu là null, kèm mức nền và lớp chu kỳ khi có",
          security: sessionSecurity,
          requestParams: {
            query: z.object({
              metric: z.string().meta({ description: "Mã chỉ số trong danh mục, có trend = true", example: "hrv.night_avg" }),
              range: z.enum(TREND_RANGES.map(String) as [string, ...string[]]).meta({ description: "Số ngày", example: "30" }),
              end: z
                .string()
                .optional()
                .meta({ description: "Ngày cuối YYYY-MM-DD theo giờ Việt Nam; bỏ trống là hôm nay", example: "2026-12-12" }),
            }),
          },
          responses: {
            "200": { description: "Chuỗi điểm theo ngày, cũ trước; status ok, no_data hoặc unsupported", ...json(TrendResponseSchema) },
            "400": errorResponse(
              "VALIDATION_FAILED: metric thiếu, không có trong danh mục hoặc không có xu hướng; range không phải 7/30/90; end sai dạng hoặc ở tương lai",
            ),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/metrics/{screen}": {
        get: {
          operationId: "getMetricScreen",
          summary: "Một màn Chỉ số của chính mình cho một ngày: mọi mã của màn có mặt kèm status ok, no_data hoặc unsupported",
          security: sessionSecurity,
          requestParams: {
            path: z.object({ screen: z.enum(METRIC_SCREENS).meta({ description: "Tên màn", example: "recovery" }) }),
            query: z.object({
              date: z
                .string()
                .optional()
                .meta({ description: "Ngày YYYY-MM-DD theo giờ Việt Nam; bỏ trống là hôm nay", example: "2026-12-12" }),
            }),
          },
          responses: {
            "200": { description: "Phản hồi của màn, phân biệt theo trường screen", ...json(MetricScreenResponseSchema) },
            "400": errorResponse("VALIDATION_FAILED: screen lạ (details.path = screen) hoặc date sai dạng, ở tương lai (details.path = date)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/activities/{id}": {
        get: {
          operationId: "getActivityDetail",
          summary: "Chi tiết một hoạt động của chính mình: chỉ số buổi tập, tổng đoạn, vùng nhịp tim và công suất; không có đường chạy",
          security: sessionSecurity,
          requestParams: { path: z.object({ id: z.string().meta({ description: "Mã hoạt động Garmin", example: "25073232194" }) }) },
          responses: {
            "200": { description: "Chi tiết hoạt động", ...json(ActivityDetailSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "404": errorResponse("NOT_FOUND: không tồn tại, sai định dạng hoặc của người khác"),
            "429": rateLimited,
          },
        },
      },
      "/api/sync/{runId}": {
        get: {
          operationId: "getSyncRun",
          summary: "Một lần đồng bộ của chính mình",
          security: sessionSecurity,
          requestParams: { path: z.object({ runId: z.string() }) },
          responses: {
            "200": { description: "Lần đồng bộ", ...json(SyncRunSchema) },
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "404": errorResponse("NOT_FOUND: không tồn tại, sai định dạng hoặc của người khác"),
            "429": rateLimited,
          },
        },
      },
    },
  });
}
