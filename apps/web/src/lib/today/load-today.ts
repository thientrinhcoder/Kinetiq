import type { TodayResponse } from "@kinetiq/contracts";
import { headers } from "next/headers";
import { createApiClient } from "@/lib/api";
import { createApiDataSource, DATA_SOURCE_KIND, getDataSource, type MockScenario } from "@/lib/data-source";

export interface LoadTodayOptions {
  /** Kịch bản dữ liệu mẫu (`?kich-ban=`); chế độ api bỏ qua. */
  scenario?: MockScenario;
}

/**
 * Tóm tắt một ngày cho màn Hôm nay (`date` dạng `YYYY-MM-DD`, giờ Việt Nam). Chế độ `mock` trả fixture;
 * chế độ api gọi `GET /api/today?date=` từ server và chuyển tiếp cookie phiên của yêu cầu hiện tại
 * (Next không tự gửi cookie của trình duyệt khi server component gọi API). Lỗi là `ApiClientError`.
 */
export async function loadToday(date: string, { scenario }: LoadTodayOptions = {}): Promise<TodayResponse> {
  if (DATA_SOURCE_KIND === "mock") return getDataSource({ scenario }).getToday({ date });
  const cookie = (await headers()).get("cookie");
  const client = createApiClient({ headers: cookie ? { cookie } : undefined });
  return createApiDataSource(client).getToday({ date });
}
