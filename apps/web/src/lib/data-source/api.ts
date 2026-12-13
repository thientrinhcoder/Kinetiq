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
    getProfile: () => client.call(endpoints.profile),
    updateProfile: (request) => client.call(endpoints.updateProfile, { body: request }),
    getLabResults: async () => (await client.call(endpoints.labResults)).results,
    createLabResults: async (request) => (await client.call(endpoints.createLabResults, { body: request })).results,
    updateLabResult: (id, request) => client.call(endpoints.updateLabResult(id), { body: request }),
    deleteLabResult: (id) => client.call(endpoints.deleteLabResult(id)),
  };
}
