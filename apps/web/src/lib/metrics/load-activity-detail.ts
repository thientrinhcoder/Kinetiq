import type { ActivityDetail } from "@kinetiq/contracts";
import type { MockScenario } from "@/lib/data-source";
import { metricsDataSource } from "./load-metrics";

/*
 * Lối lấy chi tiết một hoạt động (`GET /api/activities/:id`) cho server component, cùng cách chọn nguồn với
 * `load-metrics.ts` (dùng chung `metricsDataSource`): chế độ `mock` đọc fixture, chế độ api chuyển tiếp cookie phiên của yêu cầu hiện tại.
 * Lỗi là `ApiClientError`; 404 nghĩa là buổi tập không có hoặc không thuộc người dùng.
 */

export async function loadActivityDetail(activityId: string, scenario?: MockScenario): Promise<ActivityDetail> {
  return (await metricsDataSource({ scenario })).getActivityDetail(activityId);
}
