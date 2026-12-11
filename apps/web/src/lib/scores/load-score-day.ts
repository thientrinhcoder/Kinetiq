import type { ScoreDay } from "@kinetiq/contracts";
import { headers } from "next/headers";
import { createApiClient, endpoints, type ApiClient } from "@/lib/api";
import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { DEFAULT_SCORE_SAMPLE, SCORE_SAMPLES, type ScoreSample } from "./score-samples";

export interface LoadScoreDayOptions {
  /** Mẫu cố định từ `?mau=` của trang; có mẫu thì không gọi API. */
  sample?: ScoreSample;
  /** Lớp gọi API; mặc định gọi thẳng apps/api và chuyển tiếp cookie phiên của yêu cầu hiện tại. */
  client?: ApiClient;
}

/** Client phía server: Next không tự gửi cookie của trình duyệt khi server component gọi API. */
async function serverClient(): Promise<ApiClient> {
  const cookie = (await headers()).get("cookie");
  return createApiClient({ headers: cookie ? { cookie } : undefined });
}

/**
 * Điểm và thành phần giải thích của một ngày (`date` dạng `YYYY-MM-DD`, giờ Việt Nam). Đây là lối duy
 * nhất màn giải thích lấy dữ liệu điểm:
 * - có `sample` (`?mau=`): trả mẫu cố định mang đúng `date`, không gọi API;
 * - chế độ `mock` (`NEXT_PUBLIC_KINETIQ_DATA_SOURCE`): trả mẫu mặc định, không gọi API;
 * - còn lại gọi `GET /api/scores/:date`. Lỗi là `ApiClientError` (401, mạng, lệch hợp đồng…), trang tự
 *   hiển thị như các màn khác.
 */
export async function loadScoreDay(date: string, { sample, client }: LoadScoreDayOptions = {}): Promise<ScoreDay> {
  if (sample !== undefined || DATA_SOURCE_KIND === "mock") {
    return { ...SCORE_SAMPLES[sample ?? DEFAULT_SCORE_SAMPLE], date };
  }
  return (client ?? (await serverClient())).call(endpoints.scoreDay(date));
}
