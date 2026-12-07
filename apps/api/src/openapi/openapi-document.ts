import {
  AdminResetPasswordRequestSchema,
  ApiErrorSchema,
  AuthApiErrorSchema,
  ChangePasswordRequestSchema,
  CreateMemberRequestSchema,
  CreateMemberResponseSchema,
  HealthResponseSchema,
  ListMembersResponseSchema,
  MeResponseSchema,
  SyncRequestSchema,
  SyncRunSchema,
} from "@kinetiq/contracts";
import { z } from "zod";
import { createDocument } from "zod-openapi";
import { API_VERSION } from "../config.js";

const json = <T>(schema: T) => ({ content: { "application/json": { schema } } });
const errorResponse = (description: string) => ({ description, ...json(ApiErrorSchema) });
const authErrorResponse = (description: string) => ({ description, ...json(AuthApiErrorSchema) });
const rateLimited = errorResponse("Vượt giới hạn tần suất (RATE_LIMITED), kèm header Retry-After");
const unauthenticated = authErrorResponse("Không có phiên hợp lệ (UNAUTHENTICATED)");
const passwordChangeRequired = authErrorResponse("Đang dùng mật khẩu tạm, phải đổi trước (PASSWORD_CHANGE_REQUIRED)");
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
          summary: "Người dùng của phiên hiện tại; vẫn trả 200 khi mustChangePassword",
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
            "Admin thêm thành viên: luôn vai trò member, mustChangePassword = true; đường tạo tài khoản duy nhất qua HTTP",
          security: sessionSecurity,
          requestBody: { required: true, ...json(CreateMemberRequestSchema) },
          responses: {
            "201": { description: "Đã tạo tài khoản", ...json(CreateMemberResponseSchema) },
            "400": {
              description:
                "WEAK_PASSWORD (AuthApiError); VALIDATION_FAILED (ApiError) khi thiếu trường, email sai định dạng, họ tên rỗng hoặc dài hơn 80 ký tự, hay gửi trường lạ như role",
              content: { "application/json": { schema: z.union([AuthApiErrorSchema, ApiErrorSchema]) } },
            },
            "401": unauthenticated,
            "403": authErrorResponse("FORBIDDEN (không phải Admin) hoặc PASSWORD_CHANGE_REQUIRED"),
            "409": authErrorResponse("EMAIL_TAKEN: email đã có tài khoản (không phân biệt hoa thường)"),
            "429": rateLimited,
          },
        },
      },
      "/api/admin/users/reset-password": {
        post: {
          operationId: "adminResetPassword",
          summary: "Admin đặt mật khẩu tạm cho thành viên theo email; bật mustChangePassword, thu hồi mọi phiên của họ",
          security: sessionSecurity,
          requestBody: { required: true, ...json(AdminResetPasswordRequestSchema) },
          responses: {
            "204": { description: "Đã đặt mật khẩu tạm" },
            "400": {
              description:
                "WEAK_PASSWORD hoặc CANNOT_RESET_OWN_PASSWORD (AuthApiError); VALIDATION_FAILED (ApiError) khi email sai định dạng",
              content: { "application/json": { schema: z.union([AuthApiErrorSchema, ApiErrorSchema]) } },
            },
            "401": unauthenticated,
            "403": authErrorResponse("FORBIDDEN (không phải Admin) hoặc PASSWORD_CHANGE_REQUIRED"),
            "404": authErrorResponse("MEMBER_NOT_FOUND"),
            "429": rateLimited,
          },
        },
      },
      "/api/sync": {
        post: {
          operationId: "requestSync",
          summary: "Yêu cầu đồng bộ dữ liệu ngay",
          security: sessionSecurity,
          requestBody: { required: true, ...json(SyncRequestSchema) },
          responses: {
            "202": { description: "Đã xếp hàng lần đồng bộ", ...json(SyncRunSchema) },
            "400": errorResponse("Đầu vào sai (VALIDATION_FAILED)"),
            "401": unauthenticated,
            "403": passwordChangeRequired,
            "429": rateLimited,
          },
        },
      },
    },
  });
}
