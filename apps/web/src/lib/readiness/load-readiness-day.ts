import type { ReadinessDay } from "@kinetiq/contracts";
import { headers } from "next/headers";
import { createApiClient, endpoints, type ApiClient } from "@/lib/api";

export interface LoadReadinessDayOptions {
  /** Lớp gọi API; mặc định gọi thẳng apps/api và chuyển tiếp cookie phiên của yêu cầu hiện tại. */
  client?: ApiClient;
}

/** Client phía server: Next không tự gửi cookie của trình duyệt khi server component gọi API. */
async function serverClient(): Promise<ApiClient> {
  const cookie = (await headers()).get("cookie");
  return createApiClient({ headers: cookie ? { cookie } : undefined });
}

/**
 * Sẵn sàng tập của một ngày (`date` dạng `YYYY-MM-DD`, giờ Việt Nam) từ `GET /api/readiness/:date`. Không có dữ
 * liệu mẫu: luôn đọc điểm đã tính từ dữ liệu thật. Lỗi là `ApiClientError` (401, mạng, lệch hợp đồng…), trang tự hiển thị.
 */
export async function loadReadinessDay(date: string, { client }: LoadReadinessDayOptions = {}): Promise<ReadinessDay> {
  return (client ?? (await serverClient())).call(endpoints.readinessDay(date));
}
