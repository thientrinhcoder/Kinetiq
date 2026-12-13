import type { TrainingStatusDay } from "@kinetiq/contracts";
import { headers } from "next/headers";
import { createApiClient, endpoints, type ApiClient } from "@/lib/api";

export interface LoadTrainingStatusDayOptions {
  /** Lớp gọi API; mặc định gọi thẳng apps/api và chuyển tiếp cookie phiên của yêu cầu hiện tại. */
  client?: ApiClient;
}

/** Client phía server: Next không tự gửi cookie của trình duyệt khi server component gọi API. */
async function serverClient(): Promise<ApiClient> {
  const cookie = (await headers()).get("cookie");
  return createApiClient({ headers: cookie ? { cookie } : undefined });
}

/**
 * Trạng thái tập luyện của một ngày (`date` dạng `YYYY-MM-DD`, giờ Việt Nam) từ `GET /api/training-status/:date`.
 * Không có dữ liệu mẫu: chỉ số này luôn đọc nhãn đã tính từ tải tập thật. Lỗi là `ApiClientError` (401, mạng, lệch
 * hợp đồng…), trang tự hiển thị.
 */
export async function loadTrainingStatusDay(
  date: string,
  { client }: LoadTrainingStatusDayOptions = {},
): Promise<TrainingStatusDay> {
  return (client ?? (await serverClient())).call(endpoints.trainingStatusDay(date));
}
