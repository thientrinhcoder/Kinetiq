import type {
  ConnectionCheckResult,
  GarminConnectRequest,
  HealthResponse,
  SourceConnection,
  SyncRequest,
  SyncRun,
  TodayResponse,
} from "@kinetiq/contracts";

/**
 * Giao diện dữ liệu duy nhất mà màn hình được gọi. Màn hình không biết dữ liệu đến từ
 * fixture hay API thật; lỗi luôn là `ApiClientError` từ `@/lib/api`.
 */
export interface DataSource {
  getHealth(): Promise<HealthResponse>;
  /** `date` dạng `YYYY-MM-DD`; bỏ trống là hôm nay theo giờ của người dùng. */
  getToday(options?: { date?: string }): Promise<TodayResponse>;
  requestSync(request?: SyncRequest): Promise<SyncRun>;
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
}
