import {
  ActivityDetailSchema,
  ConnectionCheckResultSchema,
  GarminConnectRequestSchema,
  HealthResponseSchema,
  METRIC_SCREEN_RESPONSE_SCHEMAS,
  MetricCatalogResponseSchema,
  ScoreDaySchema,
  SourceConnectionSchema,
  SyncRequestSchema,
  SyncRunSchema,
  SyncStatusSchema,
  TodayResponseSchema,
  TrendResponseSchema,
  type MetricScreen,
  type MetricScreenResponseMap,
} from "@kinetiq/contracts";
import type { Schema } from "./schema";

/**
 * Phản hồi không có nội dung cần đọc (ví dụ 204 của `DELETE`). Hợp đồng chưa chốt thân trả về của
 * `DELETE /api/sources/garmin`, nên nhận cả thân rỗng lẫn một `SourceConnection`; mọi thân khác là lệch hợp đồng.
 */
export const NoContentSchema: Schema<void> = {
  safeParse(data) {
    if (data === undefined) return { success: true, data: undefined };
    const parsed = SourceConnectionSchema.safeParse(data);
    return parsed.success ? { success: true, data: undefined } : { success: false, error: parsed.error };
  },
};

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
  /** Trạng thái đồng bộ của người đang đăng nhập: lần chạy mới nhất, mốc thành công, thời gian chờ. */
  syncStatus: defineEndpoint({ method: "GET", path: "/api/sync/status", response: SyncStatusSchema }),
  /** Một lần đồng bộ theo `runId` (UUID từ `POST /api/sync`); dùng để hỏi lại tới khi xong. */
  syncRun: (runId: string) =>
    defineEndpoint({
      method: "GET",
      path: `/api/sync/${encodeURIComponent(runId)}`,
      response: SyncRunSchema,
    }),
  /** Điểm và thành phần giải thích của một ngày (`YYYY-MM-DD`, giờ Việt Nam) của người đang đăng nhập. */
  scoreDay: (date: string) =>
    defineEndpoint({
      method: "GET",
      path: `/api/scores/${encodeURIComponent(date)}`,
      response: ScoreDaySchema,
    }),
  /** Tóm tắt một ngày (`?date=YYYY-MM-DD`, bỏ trống là hôm nay giờ Việt Nam) của người đang đăng nhập. */
  today: defineEndpoint({ method: "GET", path: "/api/today", response: TodayResponseSchema }),
  /** Danh mục chỉ số: tên tiếng Việt, đơn vị, nguồn, màn, mức hỗ trợ, định dạng của mọi mã. */
  metricsCatalog: defineEndpoint({
    method: "GET",
    path: "/api/metrics/catalog",
    response: MetricCatalogResponseSchema,
  }),
  /** Một màn của tab Chỉ số (`?date=YYYY-MM-DD`, bỏ trống là hôm nay giờ Việt Nam); phản hồi theo đúng màn. */
  metricsScreen: <S extends MetricScreen>(screen: S): Endpoint<never, MetricScreenResponseMap[S]> =>
    defineEndpoint({
      method: "GET",
      path: `/api/metrics/${encodeURIComponent(screen)}`,
      // TypeScript không nối được kiểu của bảng tra theo tham số generic `S`; bảng
      // `METRIC_SCREEN_RESPONSE_SCHEMAS` ghép mỗi màn với đúng schema của nó nên ép kiểu này an toàn.
      response: METRIC_SCREEN_RESPONSE_SCHEMAS[screen] as Schema<MetricScreenResponseMap[S]>,
    }),
  /** Xu hướng một chỉ số (`?metric=&range=7|30|90&end=YYYY-MM-DD`). */
  metricsTrend: defineEndpoint({ method: "GET", path: "/api/metrics/trend", response: TrendResponseSchema }),
  /** Chi tiết một hoạt động theo `activityId`; không có toạ độ. */
  activityDetail: (activityId: string) =>
    defineEndpoint({
      method: "GET",
      path: `/api/activities/${encodeURIComponent(activityId)}`,
      response: ActivityDetailSchema,
    }),
  // Kết nối Garmin của người đang đăng nhập. Key chỉ đi theo chiều gửi (PUT), không bao giờ trả về.
  garminConnection: defineEndpoint({
    method: "GET",
    path: "/api/sources/garmin",
    response: SourceConnectionSchema,
  }),
  /** Lưu key mới (thay key cũ) rồi kiểm tra ngay; `ok = false` vẫn là HTTP 200. */
  garminConnect: defineEndpoint({
    method: "PUT",
    path: "/api/sources/garmin",
    request: GarminConnectRequestSchema,
    response: ConnectionCheckResultSchema,
  }),
  /** "Kiểm tra kết nối" với key đang lưu. */
  garminCheck: defineEndpoint({
    method: "POST",
    path: "/api/sources/garmin/check",
    response: ConnectionCheckResultSchema,
  }),
  /** Ngắt kết nối: xoá key đã lưu. */
  garminDisconnect: defineEndpoint({
    method: "DELETE",
    path: "/api/sources/garmin",
    response: NoContentSchema,
  }),
};
