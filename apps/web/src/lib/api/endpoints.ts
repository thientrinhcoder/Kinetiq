import {
  HealthResponseSchema,
  SyncRequestSchema,
  SyncRunSchema,
  TodayResponseSchema,
} from "@kinetiq/contracts";
import type { Schema } from "./schema";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type ApiPath = `/api/${string}`;

/**
 * Khai báo một endpoint: method, path và schema lấy từ `@kinetiq/contracts`.
 * `Req` là `never` khi endpoint không nhận thân yêu cầu.
 */
export interface Endpoint<Req, Res> {
  readonly method: HttpMethod;
  readonly path: ApiPath;
  readonly request?: Schema<Req>;
  readonly response: Schema<Res>;
}

export function defineEndpoint<Res, Req = never>(endpoint: {
  method: HttpMethod;
  path: ApiPath;
  request?: Schema<Req>;
  response: Schema<Res>;
}): Endpoint<Req, Res> {
  return endpoint;
}

/** Mọi endpoint mà web gọi. Thêm endpoint mới bằng một dòng `defineEndpoint` ở đây. */
export const endpoints = {
  health: defineEndpoint({ method: "GET", path: "/api/health", response: HealthResponseSchema }),
  sync: defineEndpoint({
    method: "POST",
    path: "/api/sync",
    request: SyncRequestSchema,
    response: SyncRunSchema,
  }),
  // API chưa có endpoint này; hợp đồng đã chốt ở `TodayResponseSchema` (`?date=YYYY-MM-DD`).
  today: defineEndpoint({ method: "GET", path: "/api/today", response: TodayResponseSchema }),
};
