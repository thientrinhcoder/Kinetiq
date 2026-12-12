import { createApiClient, endpoints, type ApiClient } from "@/lib/api";
import type { DataSource } from "./types";

/** Nguồn dữ liệu thật: gọi API qua lớp có kiểu của `@/lib/api`. */
export function createApiDataSource(client: ApiClient = createApiClient()): DataSource {
  return {
    getHealth: () => client.call(endpoints.health),
    getToday: ({ date } = {}) => client.call(endpoints.today, { searchParams: { date } }),
    requestSync: (request = { source: "garmin" }) => client.call(endpoints.sync, { body: request }),
    getSyncStatus: () => client.call(endpoints.syncStatus),
    getSyncRun: (runId) => client.call(endpoints.syncRun(runId)),
    getGarminConnection: () => client.call(endpoints.garminConnection),
    connectGarmin: (request) => client.call(endpoints.garminConnect, { body: request }),
    checkGarminConnection: () => client.call(endpoints.garminCheck),
    disconnectGarmin: () => client.call(endpoints.garminDisconnect),
    getMetricsCatalog: () => client.call(endpoints.metricsCatalog),
    getMetricsScreen: (screen, { date } = {}) => client.call(endpoints.metricsScreen(screen), { searchParams: { date } }),
    getMetricTrend: ({ metric, range, end }) =>
      client.call(endpoints.metricsTrend, { searchParams: { metric, range: String(range), end } }),
    getActivityDetail: (activityId) => client.call(endpoints.activityDetail(activityId)),
  };
}
