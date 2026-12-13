import { createApiClient, endpoints, type ApiClient } from "@/lib/api";
import type { DataSource, LabExtractUpload } from "./types";

/** Thân multipart của `POST /api/me/lab-results/extract`: tệp ở trường `file` và đồng ý `consent` = `"true"`. */
export function buildLabExtractForm({ file, fileName }: LabExtractUpload): FormData {
  const form = new FormData();
  form.set("consent", "true");
  form.set("file", file, fileName);
  return form;
}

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
    getProfile: () => client.call(endpoints.profile),
    updateProfile: (request) => client.call(endpoints.updateProfile, { body: request }),
    getBodyMeasurements: async () => (await client.call(endpoints.bodyMeasurements)).measurements,
    saveBodyMeasurement: (date, request) => client.call(endpoints.upsertBodyMeasurement(date), { body: request }),
    deleteBodyMeasurement: (date) => client.call(endpoints.deleteBodyMeasurement(date)),
    getLabResults: async () => (await client.call(endpoints.labResults)).results,
    createLabResults: async (request) => (await client.call(endpoints.createLabResults, { body: request })).results,
    updateLabResult: (id, request) => client.call(endpoints.updateLabResult(id), { body: request }),
    deleteLabResult: (id) => client.call(endpoints.deleteLabResult(id)),
    getLabExtractStatus: () => client.call(endpoints.labExtractStatus),
    extractLabResults: (upload, { signal } = {}) =>
      client.call(endpoints.extractLabResults, { body: buildLabExtractForm(upload), signal }),
  };
}
