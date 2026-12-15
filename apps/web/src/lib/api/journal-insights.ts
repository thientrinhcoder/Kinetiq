import {
  HabitImpactListResponseSchema,
  WEEKLY_SUMMARY_LIST_MAX,
  WeeklySummaryListResponseSchema,
  type HabitImpactListResponse,
  type WeeklySummary,
} from "@kinetiq/contracts";
import { createApiClient, type ApiClient } from "./client";
import { defineEndpoint } from "./endpoints";

// Kết quả rút ra từ nhật ký: tác động thói quen (tính khi đọc, cửa sổ 90 ngày) và tổng kết tuần đã lưu.
// Chỉ đọc API thật; phản hồi lệch hợp đồng bị lớp gọi API chặn bằng schema của `@kinetiq/contracts`.

/** Số tuần tải một lần cho thẻ Tổng kết tuần (đổi tuần là đổi state, không gọi lại). */
export const WEEKLY_SUMMARY_PAGE = 4;

export const journalInsightEndpoints = {
  /** `GET /api/me/journal/habit-impacts`: mỗi mục nhật ký được xét một dòng, mục riêng tư không bao giờ có mặt. */
  habitImpacts: defineEndpoint({
    method: "GET",
    path: "/api/me/journal/habit-impacts",
    response: HabitImpactListResponseSchema,
  }),
  /** `GET /api/me/weekly-summaries?limit=`: tuần mới nhất ở đầu, `summaries: []` khi chưa có tuần nào. */
  weeklySummaries: defineEndpoint({
    method: "GET",
    path: "/api/me/weekly-summaries",
    response: WeeklySummaryListResponseSchema,
  }),
};

/** Tác động thói quen của người đang đăng nhập. */
export function habitImpacts(client: ApiClient = createApiClient()): Promise<HabitImpactListResponse> {
  return client.call(journalInsightEndpoints.habitImpacts);
}

/** Tối đa `limit` tuần tổng kết gần nhất (1–12), tuần mới nhất trước. */
export async function weeklySummaries(
  limit: number = WEEKLY_SUMMARY_PAGE,
  client: ApiClient = createApiClient(),
): Promise<WeeklySummary[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > WEEKLY_SUMMARY_LIST_MAX) {
    throw new RangeError(`Số tuần phải từ 1 tới ${WEEKLY_SUMMARY_LIST_MAX}, nhận ${limit}`);
  }
  const response = await client.call(journalInsightEndpoints.weeklySummaries, {
    searchParams: { limit: String(limit) },
  });
  return response.summaries;
}
