import type {
  ActivityDetail,
  ConnectionCheckResult,
  GarminConnectRequest,
  HealthResponse,
  MetricCatalogResponse,
  MetricCode,
  MetricScreen,
  MetricScreenResponseMap,
  SourceConnection,
  SyncRequest,
  SyncRun,
  SyncStatus,
  TodayResponse,
  TrendRange,
  TrendResponse,
} from "@kinetiq/contracts";

/** Tham số xu hướng; `end` dạng `YYYY-MM-DD`, bỏ trống là hôm nay giờ Việt Nam. */
export interface MetricTrendQuery {
  metric: MetricCode;
  range: TrendRange;
  end?: string;
}

/**
 * Giao diện dữ liệu duy nhất mà màn hình được gọi. Màn hình không biết dữ liệu đến từ
 * fixture hay API thật; lỗi luôn là `ApiClientError` từ `@/lib/api`.
 */
export interface DataSource {
  getHealth(): Promise<HealthResponse>;
  /** `date` dạng `YYYY-MM-DD`; bỏ trống là hôm nay theo giờ của người dùng. */
  getToday(options?: { date?: string }): Promise<TodayResponse>;
  /** "Đồng bộ ngay" (`POST /api/sync`). Bấm trong thời gian chờ ném `ApiClientError` `rate_limited` kèm `retryAfterSec`. */
  requestSync(request?: SyncRequest): Promise<SyncRun>;
  /** Trạng thái đồng bộ hiện tại (`GET /api/sync/status`): lần chạy mới nhất, mốc "Cập nhật lúc", thời gian chờ. */
  getSyncStatus(): Promise<SyncStatus>;
  /** Một lần đồng bộ (`GET /api/sync/:runId`), để hỏi lại tới khi `succeeded` hoặc `failed`. */
  getSyncRun(runId: string): Promise<SyncRun>;
  /** Trạng thái kết nối Garmin của người đang đăng nhập (`GET /api/sources/garmin`). Không chứa key. */
  getGarminConnection(): Promise<SourceConnection>;
  /**
   * Lưu key mới rồi kiểm tra ngay (`PUT /api/sources/garmin`). Key sai là kết quả `ok = false`,
   * không phải lỗi ném ra. Nơi gọi không được giữ key sau khi hàm trả.
   */
  connectGarmin(request: GarminConnectRequest): Promise<ConnectionCheckResult>;
  /** "Kiểm tra kết nối" với key đang lưu (`POST /api/sources/garmin/check`). */
  checkGarminConnection(): Promise<ConnectionCheckResult>;
  /** Ngắt kết nối, xoá key đã lưu (`DELETE /api/sources/garmin`). */
  disconnectGarmin(): Promise<void>;
  /** Danh mục chỉ số (`GET /api/metrics/catalog`). */
  getMetricsCatalog(): Promise<MetricCatalogResponse>;
  /** Một màn của tab Chỉ số (`GET /api/metrics/:screen?date=`); `date` bỏ trống là hôm nay. */
  getMetricsScreen<S extends MetricScreen>(screen: S, options?: { date?: string }): Promise<MetricScreenResponseMap[S]>;
  /** Xu hướng 7/30/90 ngày của một chỉ số (`GET /api/metrics/trend`). */
  getMetricTrend(query: MetricTrendQuery): Promise<TrendResponse>;
  /** Chi tiết một hoạt động (`GET /api/activities/:id`); không có thì ném `ApiClientError` 404. */
  getActivityDetail(activityId: string): Promise<ActivityDetail>;
}
