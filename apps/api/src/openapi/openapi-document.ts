import {
  ApiErrorSchema,
  AuthApiErrorSchema,
  HealthResponseSchema,
  MeResponseSchema,
  SyncRequestSchema,
  SyncRunSchema,
} from "@kinetiq/contracts";
import { createDocument } from "zod-openapi";
import { API_VERSION } from "../config.js";

const json = <T>(schema: T) => ({ content: { "application/json": { schema } } });
const errorResponse = (description: string) => ({ description, ...json(ApiErrorSchema) });

/** Tài liệu OpenAPI sinh từ đúng các schema Zod mà API dùng để kiểm tra. */
export function buildOpenApiDocument(): ReturnType<typeof createDocument> {
  return createDocument({
    openapi: "3.1.0",
    info: { title: "Kinetiq API", version: API_VERSION },
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Kiểm tra dịch vụ còn sống",
          responses: {
            "200": { description: "Dịch vụ hoạt động", ...json(HealthResponseSchema) },
            "429": errorResponse("Vượt giới hạn tần suất (RATE_LIMITED), kèm header Retry-After"),
          },
        },
      },
      "/api/me": {
        get: {
          operationId: "getMe",
          summary: "Người dùng của phiên hiện tại (cookie phiên hoặc Authorization: Bearer)",
          responses: {
            "200": { description: "Phiên hợp lệ", ...json(MeResponseSchema) },
            "401": { description: "Không có phiên hợp lệ (UNAUTHENTICATED)", ...json(AuthApiErrorSchema) },
            "429": errorResponse("Vượt giới hạn tần suất (RATE_LIMITED), kèm header Retry-After"),
          },
        },
      },
      "/api/sync": {
        post: {
          operationId: "requestSync",
          summary: "Yêu cầu đồng bộ dữ liệu ngay",
          requestBody: { required: true, ...json(SyncRequestSchema) },
          responses: {
            "202": { description: "Đã xếp hàng lần đồng bộ", ...json(SyncRunSchema) },
            "400": errorResponse("Đầu vào sai (VALIDATION_FAILED)"),
            "429": errorResponse("Vượt giới hạn tần suất (RATE_LIMITED), kèm header Retry-After"),
          },
        },
      },
    },
  });
}
