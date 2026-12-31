import {
  AiChatEventSchema,
  AiChatRequestSchema,
  AiConversationListResponseSchema,
  AiConversationSchema,
  AiMessageListResponseSchema,
  AcceptInviteRequestSchema,
  ActivityDetailSchema,
  AcceptInviteResponseSchema,
  ApiErrorSchema,
  AuthApiErrorSchema,
  ChangePasswordRequestSchema,
  ConnectionCheckResultSchema,
  GarminConnectRequestSchema,
  HabitImpactListResponseSchema,
  ProactiveAlertListResponseSchema,
  WeeklySummaryListResponseSchema,
  CreateJournalItemRequestSchema,
  CreateLabResultsRequestSchema,
  CreateMemberRequestSchema,
  CreateMemberResponseSchema,
  ExtractLabResultsResponseSchema,
  HealthResponseSchema,
  IssueInviteResponseSchema,
  JournalDayListResponseSchema,
  JournalDaySchema,
  JournalItemListResponseSchema,
  JournalItemSchema,
  JournalPromptSchema,
  JournalSettingsSchema,
  LabExtractStatusResponseSchema,
  LabResultListResponseSchema,
  LabResultSchema,
  ListMembersResponseSchema,
  MeResponseSchema,
  METRIC_SCREENS,
  MetricCatalogResponseSchema,
  MetricScreenResponseSchema,
  ProfileSchema,
  PutJournalDayRequestSchema,
  PutJournalSettingsRequestSchema,
  ReadinessDaySchema,
  ReorderJournalItemsRequestSchema,
  ScoreDaySchema,
  SourceConnectionSchema,
  GarminHistorySchema,
  HistoryLoadRequestSchema,
  SyncCooldownErrorSchema,
  SyncRequestSchema,
  SyncRunSchema,
  TrainingStatusDaySchema,
  SyncStatusSchema,
  TodayResponseSchema,
  LONG_TREND_RANGES,
  TREND_BUCKETS,
  TREND_RANGES,
  TrendResponseSchema,
  UpdateJournalItemRequestSchema,
  UpdateLabResultRequestSchema,
  UpdateProfileRequestSchema,
  AgentProfileSchema,
  PutAgentProfileRequestSchema,
  ADVICE_WINDOWS,
  AiAdviceRequestSchema,
  DayAdviceSchema,
  AiCoachProfileSchema,
  AiMemoryListResponseSchema,
  AiSettingsSchema,
  PatchAiKeyRequestSchema,
  PutAiConsentRequestSchema,
  PutAiKeyRequestSchema,
} from "@kinetiq/contracts";
import { z } from "zod";
import { createDocument } from "zod-openapi";
import { API_VERSION } from "../config.js";
import { NotificationPrefsSchema, PatchNotificationPrefsRequestSchema } from "../me/weekly-summaries-body.pipe.js";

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

/** Ngày nhật ký `:date` (giờ Việt Nam). */
const aiConversationParam = { path: z.object({ id: z.string().meta({ description: "Mã hội thoại (UUID)" }) }) };
const aiConversationNotFound = errorResponse("NOT_FOUND: không có hội thoại này của người gọi hoặc mã không phải UUID");
const journalDateParam = {
  path: z.object({ date: z.string().meta({ description: "Ngày nhật ký YYYY-MM-DD theo giờ Việt Nam", example: "2026-12-12" }) }),
};
const journalItemParam = { path: z.object({ id: z.string().meta({ description: "Mã mục nhật ký (UUID)" }) }) };
const journalItemNotFound = errorResponse("NOT_FOUND: không có mục này của người gọi, mục đã lưu trữ hoặc mã không phải UUID");
const journalBadRequest = errorResponse("VALIDATION_FAILED: câu tiếng Việt theo từng trường; lỗi ở entry nào thì có tiền tố \"Mục thứ N:\"");
/** Phản hồi chung của mọi route `/api/me/journal`. */
const journalCommon = { "401": unauthenticated, "403": passwordChangeRequired, "429": rateLimited };

/** Phản hồi của hai route hỏi hãng AI trước khi ghi khoá. */
const aiKeyCheckResponses = {
  "200": { description: "Cài đặt sau khi lưu; không bao giờ có khoá, chỉ bốn ký tự cuối", ...json(AiSettingsSchema) },
  "400": errorResponse("VALIDATION_FAILED: sai dạng, trường lạ, hoặc Gemini chưa xác nhận dự án đã bật thanh toán"),
  "401": unauthenticated,
  "403": passwordChangeRequired,
  "422": errorResponse("AI_KEY_INVALID, AI_KEY_NO_CREDIT hoặc AI_MODEL_NOT_FOUND: hãng AI từ chối, không lưu gì mới"),
  "429": errorResponse("AI_RATE_LIMITED: hãng AI giới hạn tốc độ; RATE_LIMITED: quá 10 lần kiểm khoá mỗi phút"),
  "503": errorResponse("AI_UNAVAILABLE: hãng AI không phản hồi, chưa lưu gì"),
};
/** Phản hồi chung của mọi route `/api/sources/garmin/history`. */
const historyCommon = { "401": unauthenticated, "403": passwordChangeRequired, "429": rateLimited };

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
      "/api/me/journal/items": {
        get: {
          operationId: "listJournalItems",
          summary: "Danh mục nhật ký của chính mình (mục chưa lưu trữ, theo sortOrder); lần đầu thì tạo bộ mục có sẵn",
          security: sessionSecurity,
          responses: { "200": { description: "Danh mục", ...json(JournalItemListResponseSchema) }, ...journalCommon },
        },
        post: {
          operationId: "createJournalItem",
          summary: "Thêm mục riêng; tối đa 60 mục mỗi người (gồm mục có sẵn và mục đã lưu trữ)",
          security: sessionSecurity,
          requestBody: { required: true, ...json(CreateJournalItemRequestSchema) },
          responses: {
            "201": { description: "Mục vừa thêm", ...json(JournalItemSchema) },
            "400": journalBadRequest,
            "409": errorResponse("CONFLICT: đã đủ 60 mục"),
            ...journalCommon,
          },
        },
      },
      "/api/me/journal/items/order": {
        put: {
          operationId: "reorderJournalItems",
          summary: "Sắp xếp lại danh mục; danh sách phải gồm đúng các mục chưa lưu trữ, không trùng",
          security: sessionSecurity,
          requestBody: { required: true, ...json(ReorderJournalItemsRequestSchema) },
          responses: {
            "200": { description: "Danh mục theo thứ tự mới", ...json(JournalItemListResponseSchema) },
            "400": journalBadRequest,
            ...journalCommon,
          },
        },
      },
      "/api/me/journal/items/{id}": {
        patch: {
          operationId: "updateJournalItem",
          summary:
            "Sửa một phần mục chưa lưu trữ; tên chỉ đổi ở mục riêng, nhóm và kiểu chỉ đổi ở mục riêng chưa có entry",
          security: sessionSecurity,
          requestParams: journalItemParam,
          requestBody: { required: true, ...json(UpdateJournalItemRequestSchema) },
          responses: {
            "200": { description: "Mục sau khi sửa", ...json(JournalItemSchema) },
            "400": journalBadRequest,
            "404": journalItemNotFound,
            "409": errorResponse("CONFLICT: đổi nhóm hoặc kiểu của mục đã có entry"),
            ...journalCommon,
          },
        },
        delete: {
          operationId: "archiveJournalItem",
          summary: "\"Xoá\" mục riêng bằng cách lưu trữ; entry cũ giữ nguyên",
          security: sessionSecurity,
          requestParams: journalItemParam,
          responses: {
            "204": { description: "Đã lưu trữ" },
            "404": journalItemNotFound,
            "409": errorResponse("CONFLICT: mục có sẵn không xoá được, chỉ tắt được"),
            ...journalCommon,
          },
        },
      },
      "/api/me/journal/settings": {
        get: {
          operationId: "getJournalSettings",
          summary: "Giờ nhắc và tự hiện form; chưa lưu thì mặc định 22:00, bật",
          security: sessionSecurity,
          responses: { "200": { description: "Cài đặt hiện tại", ...json(JournalSettingsSchema) }, ...journalCommon },
        },
        put: {
          operationId: "putJournalSettings",
          summary: "Thay cả hai cài đặt; giờ nhắc 18:00–23:30, bước 15 phút",
          security: sessionSecurity,
          requestBody: { required: true, ...json(PutJournalSettingsRequestSchema) },
          responses: {
            "200": { description: "Cài đặt sau khi lưu", ...json(JournalSettingsSchema) },
            "400": journalBadRequest,
            ...journalCommon,
          },
        },
      },
      "/api/me/journal/prompt": {
        get: {
          operationId: "getJournalPrompt",
          summary:
            "Lời nhắc theo giờ máy chủ (giờ Việt Nam): evening từ giờ nhắc tới 03:59, backfill cho hôm qua từ 04:00 tới giờ nhắc; null khi không cần hiện",
          security: sessionSecurity,
          responses: { "200": { description: "Lời nhắc hoặc JSON null", ...json(JournalPromptSchema) }, ...journalCommon },
        },
      },
      "/api/me/journal/days": {
        get: {
          operationId: "listJournalDays",
          summary: "Lịch sử nhật ký from…to (tối đa 62 ngày), mỗi ngày một phần tử, ngày chưa ghi là empty",
          security: sessionSecurity,
          requestParams: {
            query: z.object({
              from: z.string().meta({ description: "Ngày đầu YYYY-MM-DD", example: "2026-11-15" }),
              to: z.string().meta({ description: "Ngày cuối YYYY-MM-DD, không trước from", example: "2026-12-14" }),
            }),
          },
          responses: {
            "200": { description: "Các ngày tăng dần", ...json(JournalDayListResponseSchema) },
            "400": errorResponse("VALIDATION_FAILED: thiếu from hoặc to, from sau to, hoặc quá 62 ngày"),
            ...journalCommon,
          },
        },
      },
      "/api/me/journal/days/{date}": {
        get: {
          operationId: "getJournalDay",
          summary: "Nhật ký một ngày; chưa ghi thì status empty",
          security: sessionSecurity,
          requestParams: journalDateParam,
          responses: {
            "200": { description: "Nhật ký ngày", ...json(JournalDaySchema) },
            "400": errorResponse("VALIDATION_FAILED: ngày sai dạng hoặc không có thật"),
            ...journalCommon,
          },
        },
        put: {
          operationId: "putJournalDay",
          summary:
            "Thay cả ngày trong một giao dịch (status filled); entry của mục riêng đã lưu trữ giữ nguyên. Ghi được trong 60 ngày tới ngày nhật ký hiện tại (trước 04:00 vẫn là hôm qua). Đổi mục Ốm / mệt thì xếp tính lại điểm từ ngày đó tới hôm nay",
          security: sessionSecurity,
          requestParams: journalDateParam,
          requestBody: { required: true, ...json(PutJournalDayRequestSchema) },
          responses: {
            "200": { description: "Nhật ký ngày sau khi lưu", ...json(JournalDaySchema) },
            "400": errorResponse(
              "VALIDATION_FAILED: ngày chưa tới hoặc quá 60 ngày, mục không có hoặc đã lưu trữ, giá trị không khớp kiểu mục; câu có tiền tố \"Mục thứ N:\"",
            ),
            ...journalCommon,
            "503": errorResponse("SERVICE_UNAVAILABLE: đổi mục Ốm / mệt mà chưa xếp được job tính lại điểm; nhật ký không đổi, thử lại sau"),
          },
        },
      },
      "/api/me/journal/days/{date}/skip": {
        post: {
          operationId: "skipJournalDay",
          summary: "Bỏ qua ngày chưa điền (status skipped, không hỏi lại); gọi lại vẫn 200",
          security: sessionSecurity,
          requestParams: journalDateParam,
          responses: {
            "200": { description: "Ngày đã bỏ qua", ...json(JournalDaySchema) },
            "400": errorResponse("VALIDATION_FAILED: ngày sai dạng, chưa tới hoặc quá 60 ngày"),
            "409": errorResponse("CONFLICT: ngày đã có nhật ký nên không bỏ qua được"),
            ...journalCommon,
          },
        },
      },
      "/api/me/journal/habit-impacts": {
        get: {
          operationId: "listHabitImpacts",
          summary:
            "Tác động thói quen 90 ngày kết thúc hôm nay (giờ Việt Nam): Hồi phục, HRV, Giấc ngủ sáng hôm sau giữa ngày có và không có mục; mục riêng tư không bao giờ có",
          security: sessionSecurity,
          responses: { "200": { description: "Mỗi mục được xét một dòng", ...json(HabitImpactListResponseSchema) }, ...journalCommon },
        },
      },
      "/api/me/weekly-summaries": {
        get: {
          operationId: "listWeeklySummaries",
          summary:
            "Tổng kết tuần Thứ Hai–Chủ nhật đã lưu (sinh Chủ nhật đúng giờ tổng kết tuần), tuần mới nhất ở đầu; không có xét nghiệm, ghi chú tự do hay mục riêng tư",
          security: sessionSecurity,
          requestParams: {
            query: z.object({
              limit: z.string().optional().meta({ description: "Số tuần, 1–12, mặc định 4", example: "4" }),
            }),
          },
          responses: {
            "200": { description: "Các tuần, mới nhất trước", ...json(WeeklySummaryListResponseSchema) },
            "400": errorResponse("VALIDATION_FAILED: limit không phải số nguyên 1–12"),
            ...journalCommon,
          },
        },
      },
      "/api/me/proactive-alerts": {
        get: {
          operationId: "listProactiveAlerts",
          summary: "Cảnh báo chủ động (khuyên đi khám, dấu hiệu ốm) from…to, tối đa 90 ngày, mới nhất trước, kèm chữ tin dựng sẵn",
          security: sessionSecurity,
          requestParams: {
            query: z.object({
              from: z.string().meta({ description: "Ngày đầu YYYY-MM-DD", example: "2026-11-15" }),
              to: z.string().meta({ description: "Ngày cuối YYYY-MM-DD, không trước from", example: "2026-12-14" }),
            }),
          },
          responses: {
            "200": { description: "Cảnh báo trong khoảng", ...json(ProactiveAlertListResponseSchema) },
            "400": errorResponse("VALIDATION_FAILED: thiếu from hoặc to, from sau to, hoặc quá 90 ngày"),
            ...journalCommon,
          },
        },
      },
      "/api/me/notification-prefs": {
        get: {
          operationId: "getNotificationPrefs",
          summary: "Giờ sinh tổng kết tuần vào Chủ nhật (giờ Việt Nam); chưa lưu thì mặc định 21:00",
          security: sessionSecurity,
          responses: { "200": { description: "Cài đặt hiện tại", ...json(NotificationPrefsSchema) }, ...journalCommon },
        },
        patch: {
          operationId: "patchNotificationPrefs",
          summary: "Đổi giờ tổng kết tuần; 18:00–23:30, bước 15 phút",
          security: sessionSecurity,
          requestBody: { required: true, ...json(PatchNotificationPrefsRequestSchema) },
          responses: {
            "200": { description: "Cài đặt sau khi lưu", ...json(NotificationPrefsSchema) },
            "400": errorResponse("VALIDATION_FAILED: giờ ngoài 18:00–23:30, lệch bước 15 phút, hoặc trường lạ"),
            ...journalCommon,
          },
        },
      },
      "/api/me/agent-profile": {
        get: {
          operationId: "getAgentProfile",
          summary: "Hồ sơ an toàn của trợ lý (thuốc nhịp tim, bệnh nền, chấn thương, thai kỳ); chưa lưu thì mặc định, updatedAt null",
          security: sessionSecurity,
          responses: { "200": { description: "Hồ sơ hiện tại", ...json(AgentProfileSchema) }, ...journalCommon },
        },
        put: {
          operationId: "putAgentProfile",
          summary:
            "Thay cả hồ sơ an toàn; lời khuyên buổi sáng đã lưu của hôm nay bị bỏ để màn Hôm nay dựng lại theo hồ sơ mới",
          security: sessionSecurity,
          requestBody: { required: true, ...json(PutAgentProfileRequestSchema) },
          responses: {
            "200": { description: "Hồ sơ sau khi lưu", ...json(AgentProfileSchema) },
            "400": errorResponse(
              "VALIDATION_FAILED: giá trị ngoài danh mục, ghi chú chấn thương quá 80 ký tự, trường lạ, hoặc pregnant với hồ sơ nam",
            ),
            ...journalCommon,
          },
        },
      },
      "/api/me/ai/settings": {
        get: {
          operationId: "getAiSettings",
          summary: "Cài đặt trợ lý AI: nguồn khoá, khoá riêng (bốn ký tự cuối), sự đồng ý, lượt hỏi hôm nay",
          security: sessionSecurity,
          responses: { "200": { description: "Cài đặt hiện tại", ...json(AiSettingsSchema) }, ...journalCommon },
        },
      },
      "/api/me/ai/key": {
        put: {
          operationId: "putAiKey",
          summary: "Lưu hoặc thay khoá AI riêng; kiểm khoá và mô hình với hãng trước, hỏng thì khoá cũ còn nguyên",
          security: sessionSecurity,
          requestBody: { required: true, ...json(PutAiKeyRequestSchema) },
          responses: aiKeyCheckResponses,
        },
        patch: {
          operationId: "patchAiKey",
          summary: "Đổi mô hình của khoá đã lưu; hãng báo khoá hỏng hay hết tiền thì ownKey.status đổi theo",
          security: sessionSecurity,
          requestBody: { required: true, ...json(PatchAiKeyRequestSchema) },
          responses: {
            ...aiKeyCheckResponses,
            "404": errorResponse("NOT_FOUND: chưa lưu khoá riêng"),
            "409": errorResponse("CONFLICT: khoá vừa bị thay trong lúc đang kiểm"),
          },
        },
        delete: {
          operationId: "deleteAiKey",
          summary: "Xoá khoá AI riêng; chưa có khoá thì không đổi gì",
          security: sessionSecurity,
          responses: { "200": { description: "Cài đặt sau khi xoá", ...json(AiSettingsSchema) }, ...journalCommon },
        },
      },
      "/api/me/ai/consent": {
        put: {
          operationId: "putAiConsent",
          summary: "Bật, tắt việc gửi dữ liệu tới hãng AI; tắt processing thì xoá mọi nhận định AI đã lưu",
          security: sessionSecurity,
          requestBody: { required: true, ...json(PutAiConsentRequestSchema) },
          responses: {
            "200": { description: "Cài đặt sau khi lưu", ...json(AiSettingsSchema) },
            "400": errorResponse("VALIDATION_FAILED: phiên bản thông báo không phải bản hiện hành, hoặc history bật khi processing tắt"),
            ...journalCommon,
          },
        },
      },
      "/api/me/ai/profile": {
        get: {
          operationId: "getAiCoachProfile",
          summary: "Mục tiêu và cách trợ lý xưng hô; chưa lưu thì mặc định",
          security: sessionSecurity,
          responses: { "200": { description: "Hồ sơ hiện tại", ...json(AiCoachProfileSchema) }, ...journalCommon },
        },
        put: {
          operationId: "putAiCoachProfile",
          summary: "Thay mục tiêu và cách xưng hô",
          security: sessionSecurity,
          requestBody: { required: true, ...json(AiCoachProfileSchema) },
          responses: {
            "200": { description: "Hồ sơ sau khi lưu", ...json(AiCoachProfileSchema) },
            "400": errorResponse("VALIDATION_FAILED: mục tiêu rỗng hoặc quá 200 ký tự, cách xưng hô ngoài danh mục, trường lạ"),
            ...journalCommon,
          },
        },
      },
      "/api/me/ai/memories": {
        get: {
          operationId: "listAiMemories",
          summary: "Điều trợ lý ghi nhớ về người gọi, mới nhất trước",
          security: sessionSecurity,
          responses: { "200": { description: "Danh sách ghi nhớ", ...json(AiMemoryListResponseSchema) }, ...journalCommon },
        },
      },
      "/api/me/ai/memories/{id}": {
        delete: {
          operationId: "deleteAiMemory",
          summary: "Xoá một ghi nhớ của chính mình",
          security: sessionSecurity,
          requestParams: { path: z.object({ id: z.string().meta({ description: "Mã ghi nhớ (UUID)" }) }) },
          responses: {
            "204": { description: "Đã xoá" },
            "404": errorResponse("NOT_FOUND: không có ghi nhớ này của người gọi (kể cả ghi nhớ của người khác)"),
            ...journalCommon,
          },
        },
      },
      "/api/me/journal/days/{date}/suggestion": {
        get: {
          operationId: "getJournalDaySuggestion",
          summary:
            "Ngày gần nhất trước date đã điền, chỉ giữ mục đang bật và chưa lưu trữ, bỏ mục Ốm / mệt, giữ đúng liều đã ghi",
          security: sessionSecurity,
          requestParams: journalDateParam,
          responses: {
            "200": { description: "Ngày nguồn và các entry để chép", ...json(JournalDaySchema) },
            "400": errorResponse("VALIDATION_FAILED: ngày sai dạng"),
            "404": errorResponse("NOT_FOUND: chưa có ngày nào đã ghi nhật ký trước ngày này"),
            ...journalCommon,
          },
        },
      },
      "/api/me/ai/chat": {
        post: {
          operationId: "askAssistant",
          summary:
            "Hỏi trợ lý; trả luồng SSE, mỗi sự kiện là `event: <type>` và `data: <JSON>`, kết thúc bằng done hoặc error. Mất kết nối không dừng câu trả lời. Gửi lại cùng clientMessageId thì thay câu trả lời hỏng tại chỗ",
          security: sessionSecurity,
          requestBody: { required: true, ...json(AiChatRequestSchema) },
          responses: {
            "200": { description: "Luồng sự kiện", content: { "text/event-stream": { schema: AiChatEventSchema } } },
            "400": errorResponse("VALIDATION_FAILED: câu hỏi trống, quá 2.000 ký tự hoặc trường lạ"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "404": aiConversationNotFound,
            "409": errorResponse("AI_CONSENT_REQUIRED: chưa cho phép dùng AI; AI_BUSY: đang trả lời câu trước"),
            "422": errorResponse("AI_KEY_INVALID: khoá riêng đã bị hãng AI từ chối"),
            "429": errorResponse("AI_QUOTA_EXCEEDED: hết lượt hôm nay; RATE_LIMITED: quá nhiều yêu cầu mỗi phút"),
            "503": errorResponse("AI_NOT_CONFIGURED: không có khoá nào để dùng"),
          },
        },
      },
      "/api/me/ai/chat/{messageId}/stop": {
        post: {
          operationId: "stopAssistant",
          summary: "Dừng câu trả lời đang viết và lưu phần đã có với trạng thái stopped; câu đã kết thúc thì không đổi gì",
          security: sessionSecurity,
          requestParams: { path: z.object({ messageId: z.string().meta({ description: "Mã câu trả lời, từ sự kiện start" }) }) },
          responses: {
            "204": { description: "Câu trả lời đã kết thúc" },
            "404": errorResponse("NOT_FOUND: không có câu trả lời này của người gọi"),
            ...journalCommon,
          },
        },
      },
      "/api/me/ai/conversations": {
        get: {
          operationId: "listAiConversations",
          summary: "Tối đa 100 hội thoại, mới dùng gần đây nhất trước",
          security: sessionSecurity,
          responses: { "200": { description: "Danh sách hội thoại", ...json(AiConversationListResponseSchema) }, ...journalCommon },
        },
      },
      "/api/me/ai/conversations/{id}": {
        get: {
          operationId: "getAiConversation",
          summary: "Một hội thoại, không kèm tin nhắn",
          security: sessionSecurity,
          requestParams: aiConversationParam,
          responses: { "200": { description: "Hội thoại", ...json(AiConversationSchema) }, "404": aiConversationNotFound, ...journalCommon },
        },
        delete: {
          operationId: "deleteAiConversation",
          summary: "Xoá hội thoại cùng mọi tin nhắn; ghi nhớ giữ nguyên. Câu đang viết trong đó bị dừng",
          security: sessionSecurity,
          requestParams: aiConversationParam,
          responses: { "204": { description: "Đã xoá" }, "404": aiConversationNotFound, ...journalCommon },
        },
      },
      "/api/me/ai/conversations/{id}/messages": {
        get: {
          operationId: "listAiMessages",
          summary: "Tin nhắn cũ trước; câu đang viết có trạng thái streaming kèm phần đã lưu",
          security: sessionSecurity,
          requestParams: aiConversationParam,
          responses: {
            "200": { description: "Hội thoại và tin nhắn", ...json(AiMessageListResponseSchema) },
            "404": aiConversationNotFound,
            ...journalCommon,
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
      "/api/sources/garmin/history": {
        get: {
          operationId: "getGarminHistory",
          summary: "Lịch sử Garmin đã nạp tới ngày nào, các lựa chọn nạp thêm kèm ước tính thời gian, và tiến độ lần nạp gần nhất",
          security: sessionSecurity,
          responses: {
            "200": { description: "Trạng thái lịch sử; blockedBy khác null thì chưa nạp thêm được", ...json(GarminHistorySchema) },
            ...historyCommon,
          },
        },
        post: {
          operationId: "startGarminHistoryLoad",
          summary: "Nạp thêm lịch sử cũ 3 tháng, 1 năm hoặc 2 năm: phần đầu chạy ngay, phần còn lại chạy dần mỗi đêm, từ mới về cũ",
          security: sessionSecurity,
          requestBody: { required: true, ...json(HistoryLoadRequestSchema) },
          responses: {
            "202": { description: "Đã xếp hàng; hỏi lại GET cùng đường dẫn để xem tiến độ", ...json(GarminHistorySchema) },
            "400": errorResponse("range không phải 3m, 1y hoặc 2y (VALIDATION_FAILED)"),
            "409": errorResponse("CONFLICT: 28 ngày đầu chưa xong, đang có lượt chưa xong, hoặc khoảng đã nạp. SOURCE_NOT_CONNECTED: chưa có key dùng được"),
            ...historyCommon,
          },
        },
      },
      "/api/sources/garmin/history/pause": {
        post: {
          operationId: "pauseGarminHistoryLoad",
          summary: "Tạm dừng nạp lịch sử; khúc đang kéo dở vẫn ghi xong",
          security: sessionSecurity,
          responses: {
            "200": { description: "Đã tạm dừng", ...json(GarminHistorySchema) },
            "409": errorResponse("Không có lượt nào đang chạy (CONFLICT)"),
            ...historyCommon,
          },
        },
      },
      "/api/sources/garmin/history/resume": {
        post: {
          operationId: "resumeGarminHistoryLoad",
          summary: "Nạp tiếp từ điểm dừng sau khi tạm dừng hoặc lỗi",
          security: sessionSecurity,
          responses: {
            "202": { description: "Đã xếp hàng phần kế tiếp", ...json(GarminHistorySchema) },
            "409": errorResponse("Không có lượt nào đang dừng (CONFLICT) hoặc chưa có key dùng được (SOURCE_NOT_CONNECTED)"),
            ...historyCommon,
          },
        },
      },
      "/api/sources/garmin/history/cancel": {
        post: {
          operationId: "cancelGarminHistoryLoad",
          summary: "Huỷ phần chưa nạp; dữ liệu đã nạp giữ nguyên",
          security: sessionSecurity,
          responses: {
            "200": { description: "Đã huỷ", ...json(GarminHistorySchema) },
            "409": errorResponse("Không có lượt nào để huỷ (CONFLICT)"),
            ...historyCommon,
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
            "Màn Hôm nay của chính mình trong một request: ba điểm đã làm tròn kèm cờ lý do, khuyến nghị, lời khuyên theo khung giờ (advice), bốn ô chỉ số, hoạt động, trạng thái hiệu chỉnh và thời điểm cập nhật",
          security: sessionSecurity,
          requestParams: {
            query: z.object({
              date: z
                .string()
                .optional()
                .meta({ description: "Ngày YYYY-MM-DD theo giờ Việt Nam; bỏ trống là hôm nay", example: "2026-12-11" }),
              window: z.enum(ADVICE_WINDOWS).optional().meta({
                description:
                  "Khung lời khuyên: morning từ 07:00, training từ 16:00, evening từ 21:00 (giờ Việt Nam). Bỏ trống là khung hiện tại; trước 07:00 là tổng kết evening của hôm qua; ngày đã qua chỉ có evening",
                example: "training",
              }),
            }),
          },
          responses: {
            "200": {
              description:
                "Tóm tắt ngày. Ngày chưa có dữ liệu: ba điểm null, calibration.stage = learning, khuyến nghị insufficient_data",
              ...json(TodayResponseSchema),
            },
            "400": errorResponse(
              "VALIDATION_FAILED: date sai dạng, không phải ngày có thật hoặc ở tương lai (details.path = date); window lạ hoặc chưa tới (details.path = window)",
            ),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
      "/api/me/ai/advice": {
        post: {
          operationId: "writeAiAdvice",
          summary:
            "AI viết nhận định, buổi tập và lưu ý an toàn cho lời khuyên của khung hiện tại. Có bản còn khớp số thì trả ngay, không tốn lượt; force luôn viết lại và tính một lượt",
          security: sessionSecurity,
          requestBody: { required: true, ...json(AiAdviceRequestSchema) },
          responses: {
            "200": {
              description:
                "Lời khuyên của khung. Chưa đồng ý, chưa có khoá, hết lượt hay hãng AI lỗi vẫn là 200 với bản luật (hoặc nhận định cũ còn khớp), lý do ở aiStatus",
              ...json(DayAdviceSchema),
            },
            "400": errorResponse(
              "VALIDATION_FAILED: thân sai dạng, hoặc date, window không phải ngày và khung hiện tại (details.path = date hoặc window)",
            ),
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
          summary:
            "Xu hướng của một chỉ số của chính mình: 7, 30, 90 ngày theo ngày; 365 ngày hoặc tất cả gộp theo tuần, tháng, năm. Ngày thiếu là null, kèm mức nền và lớp chu kỳ khi điểm theo ngày",
          security: sessionSecurity,
          requestParams: {
            query: z.object({
              metric: z.string().meta({ description: "Mã chỉ số trong danh mục, có trend = true", example: "hrv.night_avg" }),
              range: z
                .enum([...TREND_RANGES, ...LONG_TREND_RANGES].map(String) as [string, ...string[]])
                .meta({ description: "Số ngày, hoặc all từ ngày đầu có dữ liệu", example: "30" }),
              bucket: z.enum(TREND_BUCKETS).optional().meta({
                description:
                  "Kỳ gộp, tuần bắt đầu Thứ Hai. Bỏ trống: 7, 30, 90 trả theo ngày như trước; 365 và all tự chọn kỳ. Có kỳ thì mỗi điểm thêm avg, min, max, sum (chỉ số cộng được), daysWithData",
                example: "week",
              }),
              end: z
                .string()
                .optional()
                .meta({ description: "Ngày cuối YYYY-MM-DD theo giờ Việt Nam; bỏ trống là hôm nay", example: "2026-12-12" }),
            }),
          },
          responses: {
            "200": { description: "Chuỗi điểm theo ngày, cũ trước; status ok, no_data hoặc unsupported", ...json(TrendResponseSchema) },
            "400": errorResponse(
              "VALIDATION_FAILED: metric thiếu, không có trong danh mục hoặc không có xu hướng; range không phải 7/30/90/365/all; bucket không phải day/week/month/year; end sai dạng hoặc ở tương lai",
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
