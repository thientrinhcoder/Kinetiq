import type { ActivityDetail } from "@kinetiq/contracts";
import { headers } from "next/headers";
import { createApiClient } from "@/lib/api";
import { createApiDataSource, DATA_SOURCE_KIND, getDataSource, type DataSource, type MockScenario } from "@/lib/data-source";

/*
 * Lối lấy chi tiết một hoạt động (`GET /api/activities/:id`) cho server component, cùng cách chọn nguồn với
 * `load-metrics.ts`: chế độ `mock` đọc fixture, chế độ api chuyển tiếp cookie phiên của yêu cầu hiện tại.
 * Lỗi là `ApiClientError`; 404 nghĩa là buổi tập không có hoặc không thuộc người dùng.
 */

async function activityDataSource(scenario?: MockScenario): Promise<DataSource> {
  if (DATA_SOURCE_KIND === "mock") return getDataSource({ scenario });
  const cookie = (await headers()).get("cookie");
  return createApiDataSource(createApiClient({ headers: cookie ? { cookie } : undefined }));
}

export async function loadActivityDetail(activityId: string, scenario?: MockScenario): Promise<ActivityDetail> {
  return (await activityDataSource(scenario)).getActivityDetail(activityId);
}
