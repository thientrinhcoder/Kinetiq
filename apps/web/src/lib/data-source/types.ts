import type { HealthResponse, SyncRequest, SyncRun, TodayResponse } from "@kinetiq/contracts";

/**
 * Giao diện dữ liệu duy nhất mà màn hình được gọi. Màn hình không biết dữ liệu đến từ
 * fixture hay API thật; lỗi luôn là `ApiClientError` từ `@/lib/api`.
 */
export interface DataSource {
  getHealth(): Promise<HealthResponse>;
  /** `date` dạng `YYYY-MM-DD`; bỏ trống là hôm nay theo giờ của người dùng. */
  getToday(options?: { date?: string }): Promise<TodayResponse>;
  requestSync(request?: SyncRequest): Promise<SyncRun>;
}
