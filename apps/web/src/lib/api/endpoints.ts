import {
  ActivityDetailSchema,
  AiAdviceRequestSchema,
  AiCoachProfileSchema,
  AiMemoryListResponseSchema,
  AiSettingsSchema,
  DayAdviceSchema,
  PatchAiKeyRequestSchema,
  PutAiConsentRequestSchema,
  PutAiKeyRequestSchema,
  ConnectionCheckResultSchema,
  CreateLabResultsRequestSchema,
  ExtractLabResultsResponseSchema,
  GarminConnectRequestSchema,
  GarminHistorySchema,
  HistoryLoadRequestSchema,
  HealthResponseSchema,
  ReadinessDaySchema,
  METRIC_SCREEN_RESPONSE_SCHEMAS,
  MetricCatalogResponseSchema,
  LabExtractStatusResponseSchema,
  LabResultListResponseSchema,
  ManualBodyMeasurementListResponseSchema,
  ManualBodyMeasurementSchema,
  UpsertBodyMeasurementRequestSchema,
  LabResultSchema,
  ProfileSchema,
  ScoreDaySchema,
  type ExtractLabResultsResponse,
  SourceConnectionSchema,
  SyncRequestSchema,
  SyncRunSchema,
  SyncStatusSchema,
  TodayResponseSchema,
  TrainingStatusDaySchema,
  TrendResponseSchema,
  type MetricScreen,
  type MetricScreenResponseMap,
  UpdateLabResultRequestSchema,
  UpdateProfileRequestSchema,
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
  /** Trạng thái tập luyện một ngày (`YYYY-MM-DD`, giờ Việt Nam) của người đang đăng nhập. */
  trainingStatusDay: (date: string) =>
    defineEndpoint({
      method: "GET",
      path: `/api/training-status/${encodeURIComponent(date)}`,
      response: TrainingStatusDaySchema,
    }),
  /** Sẵn sàng tập một ngày (`YYYY-MM-DD`, giờ Việt Nam) của người đang đăng nhập. */
  readinessDay: (date: string) =>
    defineEndpoint({
      method: "GET",
      path: `/api/readiness/${encodeURIComponent(date)}`,
      response: ReadinessDaySchema,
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
  /** Hồ sơ sức khoẻ của người đang đăng nhập; chưa lưu lần nào thì trả mặc định (mọi trường trống). */
  profile: defineEndpoint({ method: "GET", path: "/api/me/profile", response: ProfileSchema }),
  /** Chỉ gửi trường đã đổi; trả hồ sơ sau khi lưu. 503 khi chưa xếp được việc tính lại điểm. */
  updateProfile: defineEndpoint({
    method: "PUT",
    path: "/api/me/profile",
    request: UpdateProfileRequestSchema,
    response: ProfileSchema,
  }),
  /** Lần khám tự nhập số đo cơ thể, mới nhất trước; chưa có thì `measurements: []`. */
  bodyMeasurements: defineEndpoint({
    method: "GET",
    path: "/api/me/body-measurements",
    response: ManualBodyMeasurementListResponseSchema,
  }),
  /** Thêm hoặc thay lần khám của ngày `date`. 503 khi chưa xếp được việc tính lại điểm (lần khám chưa đổi). */
  upsertBodyMeasurement: (date: string) =>
    defineEndpoint({
      method: "PUT",
      path: `/api/me/body-measurements/${encodeURIComponent(date)}`,
      request: UpsertBodyMeasurementRequestSchema,
      response: ManualBodyMeasurementSchema,
    }),
  /** Xoá lần khám của ngày `date` (204); 404 khi không có. */
  deleteBodyMeasurement: (date: string) =>
    defineEndpoint({
      method: "DELETE",
      path: `/api/me/body-measurements/${encodeURIComponent(date)}`,
      response: NoContentSchema,
    }),
  /** Kết quả xét nghiệm của người đang đăng nhập, ngày khám mới nhất trước; chưa có thì `results: []`. */
  labResults: defineEndpoint({ method: "GET", path: "/api/me/lab-results", response: LabResultListResponseSchema }),
  /** Thêm nhiều dòng của một lần khám trong một giao dịch (201); trả các dòng vừa lưu. */
  createLabResults: defineEndpoint({
    method: "POST",
    path: "/api/me/lab-results",
    request: CreateLabResultsRequestSchema,
    response: LabResultListResponseSchema,
  }),
  /** Chỉ gửi trường đã đổi; `source` không đổi được. 404 khi dòng không phải của người đang đăng nhập. */
  updateLabResult: (id: string) =>
    defineEndpoint({
      method: "PATCH",
      path: `/api/me/lab-results/${encodeURIComponent(id)}`,
      request: UpdateLabResultRequestSchema,
      response: LabResultSchema,
    }),
  /** Xoá một dòng (204, không có thân). */
  deleteLabResult: (id: string) =>
    defineEndpoint({
      method: "DELETE",
      path: `/api/me/lab-results/${encodeURIComponent(id)}`,
      response: NoContentSchema,
    }),
  /** Đọc phiếu khám có bật không (có khoá Claude API) và số lượt còn lại hôm nay; không tính lượt. */
  labExtractStatus: defineEndpoint({
    method: "GET",
    path: "/api/me/lab-results/extract/status",
    response: LabExtractStatusResponseSchema,
  }),
  /**
   * Đọc một phiếu khám (multipart: tệp ở trường `file`, `consent` = `"true"`; dựng bằng `buildLabExtractForm`).
   * Trả 200, không lưu gì. Lượt tính ngay khi API nhận tệp hợp lệ, huỷ giữa chừng không được hoàn.
   */
  extractLabResults: defineEndpoint<ExtractLabResultsResponse, FormData>({
    method: "POST",
    path: "/api/me/lab-results/extract",
    response: ExtractLabResultsResponseSchema,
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
  // Trợ lý AI của người đang đăng nhập. Khoá chỉ đi theo chiều gửi (PUT); phản hồi chỉ có bốn ký tự cuối.
  aiSettings: defineEndpoint({ method: "GET", path: "/api/me/ai/settings", response: AiSettingsSchema }),
  aiConsent: defineEndpoint({
    method: "PUT",
    path: "/api/me/ai/consent",
    request: PutAiConsentRequestSchema,
    response: AiSettingsSchema,
  }),
  saveAiKey: defineEndpoint({
    method: "PUT",
    path: "/api/me/ai/key",
    request: PutAiKeyRequestSchema,
    response: AiSettingsSchema,
  }),
  updateAiKeyModel: defineEndpoint({
    method: "PATCH",
    path: "/api/me/ai/key",
    request: PatchAiKeyRequestSchema,
    response: AiSettingsSchema,
  }),
  deleteAiKey: defineEndpoint({ method: "DELETE", path: "/api/me/ai/key", response: AiSettingsSchema }),
  aiCoachProfile: defineEndpoint({ method: "GET", path: "/api/me/ai/profile", response: AiCoachProfileSchema }),
  saveAiCoachProfile: defineEndpoint({
    method: "PUT",
    path: "/api/me/ai/profile",
    request: AiCoachProfileSchema,
    response: AiCoachProfileSchema,
  }),
  aiMemories: defineEndpoint({ method: "GET", path: "/api/me/ai/memories", response: AiMemoryListResponseSchema }),
  deleteAiMemory: (id: string) =>
    defineEndpoint({
      method: "DELETE",
      path: `/api/me/ai/memories/${encodeURIComponent(id)}`,
      response: NoContentSchema,
    }),
  /** Viết nhận định AI cho khung hiện tại; không viết được vẫn là 200 với lý do ở `aiStatus`. */
  aiAdvice: defineEndpoint({
    method: "POST",
    path: "/api/me/ai/advice",
    request: AiAdviceRequestSchema,
    response: DayAdviceSchema,
  }),
  /** Lịch sử Garmin đã có và tiến độ nạp thêm. */
  garminHistory: defineEndpoint({ method: "GET", path: "/api/sources/garmin/history", response: GarminHistorySchema }),
  garminHistoryStart: defineEndpoint({
    method: "POST",
    path: "/api/sources/garmin/history",
    request: HistoryLoadRequestSchema,
    response: GarminHistorySchema,
  }),
  garminHistoryPause: defineEndpoint({ method: "POST", path: "/api/sources/garmin/history/pause", response: GarminHistorySchema }),
  garminHistoryResume: defineEndpoint({ method: "POST", path: "/api/sources/garmin/history/resume", response: GarminHistorySchema }),
  garminHistoryCancel: defineEndpoint({ method: "POST", path: "/api/sources/garmin/history/cancel", response: GarminHistorySchema }),
};
