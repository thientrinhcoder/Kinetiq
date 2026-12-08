import { createApiClient, endpoints, type ApiClient } from "@/lib/api";
import type { DataSource } from "./types";

/** Nguồn dữ liệu thật: gọi API qua lớp có kiểu của `@/lib/api`. */
export function createApiDataSource(client: ApiClient = createApiClient()): DataSource {
  return {
    getHealth: () => client.call(endpoints.health),
    getToday: ({ date } = {}) => client.call(endpoints.today, { searchParams: { date } }),
    requestSync: (request = { source: "garmin" }) => client.call(endpoints.sync, { body: request }),
  };
}
