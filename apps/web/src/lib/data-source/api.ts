import {
  CreateJournalItemRequestSchema,
  JournalDayListResponseSchema,
  JournalDaySchema,
  JournalItemListResponseSchema,
  JournalItemSchema,
  JournalPromptSchema,
  JournalSettingsSchema,
  PutJournalDayRequestSchema,
  PutJournalSettingsRequestSchema,
  ReorderJournalItemsRequestSchema,
  UpdateJournalItemRequestSchema,
  type JournalPrompt,
} from "@kinetiq/contracts";
import { createApiClient, defineEndpoint, endpoints, isApiClientError, type ApiClient, type Schema } from "@/lib/api";
import type { DataSource, LabExtractUpload } from "./types";

/**
 * Thân trả về không cần đọc: nhận thân rỗng (204) hoặc một thân khớp một trong các schema đã biết, để thao tác
 * thành công không bị coi là lệch hợp đồng chỉ vì API trả kèm bản ghi. Mọi thân khác là lệch hợp đồng.
 */
function ignoredBody(...accepted: Schema<unknown>[]): Schema<void> {
  return {
    safeParse(data) {
      if (data === undefined) return { success: true, data: undefined };
      let last: ReturnType<Schema<unknown>["safeParse"]> | undefined;
      for (const schema of accepted) {
        last = schema.safeParse(data);
        if (last.success) return { success: true, data: undefined };
      }
      return { success: false, error: last && !last.success ? last.error : { issues: [{ path: [], message: "Thân phản hồi lạ" }] } };
    },
  };
}

/** `GET /me/journal/prompt` trả `null` khi không cần hiện gì; thân rỗng cũng hiểu là `null`. */
const JournalPromptResponseSchema: Schema<JournalPrompt> = {
  safeParse(data) {
    return data === undefined ? { success: true, data: null } : JournalPromptSchema.safeParse(data);
  },
};

const journalItemPath = (id: string) => `/api/me/journal/items/${encodeURIComponent(id)}` as const;
const journalDayPath = (date: string) => `/api/me/journal/days/${encodeURIComponent(date)}` as const;

/** Endpoint nhật ký hằng ngày (`/api/me/journal`). */
export const journalEndpoints = {
  items: defineEndpoint({ method: "GET", path: "/api/me/journal/items", response: JournalItemListResponseSchema }),
  createItem: defineEndpoint({
    method: "POST",
    path: "/api/me/journal/items",
    request: CreateJournalItemRequestSchema,
    response: JournalItemSchema,
  }),
  updateItem: (id: string) =>
    defineEndpoint({ method: "PATCH", path: journalItemPath(id), request: UpdateJournalItemRequestSchema, response: JournalItemSchema }),
  reorderItems: defineEndpoint({
    method: "PUT",
    path: "/api/me/journal/items/order",
    request: ReorderJournalItemsRequestSchema,
    response: ignoredBody(JournalItemListResponseSchema),
  }),
  archiveItem: (id: string) =>
    defineEndpoint({ method: "DELETE", path: journalItemPath(id), response: ignoredBody(JournalItemSchema) }),
  settings: defineEndpoint({ method: "GET", path: "/api/me/journal/settings", response: JournalSettingsSchema }),
  saveSettings: defineEndpoint({
    method: "PUT",
    path: "/api/me/journal/settings",
    request: PutJournalSettingsRequestSchema,
    response: JournalSettingsSchema,
  }),
  days: defineEndpoint({ method: "GET", path: "/api/me/journal/days", response: JournalDayListResponseSchema }),
  day: (date: string) => defineEndpoint({ method: "GET", path: journalDayPath(date), response: JournalDaySchema }),
  saveDay: (date: string) =>
    defineEndpoint({ method: "PUT", path: journalDayPath(date), request: PutJournalDayRequestSchema, response: JournalDaySchema }),
  skipDay: (date: string) =>
    defineEndpoint({ method: "POST", path: `${journalDayPath(date)}/skip`, response: ignoredBody(JournalDaySchema) }),
  suggestion: (date: string) =>
    defineEndpoint({ method: "GET", path: `${journalDayPath(date)}/suggestion`, response: JournalDaySchema }),
  prompt: defineEndpoint({ method: "GET", path: "/api/me/journal/prompt", response: JournalPromptResponseSchema }),
};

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
    getToday: ({ date, window } = {}) => client.call(endpoints.today, { searchParams: { date, window } }),
    requestSync: (request = { source: "garmin" }) => client.call(endpoints.sync, { body: request }),
    getSyncStatus: () => client.call(endpoints.syncStatus),
    getSyncRun: (runId) => client.call(endpoints.syncRun(runId)),
    getGarminConnection: () => client.call(endpoints.garminConnection),
    connectGarmin: (request) => client.call(endpoints.garminConnect, { body: request }),
    checkGarminConnection: () => client.call(endpoints.garminCheck),
    disconnectGarmin: () => client.call(endpoints.garminDisconnect),
    getGarminHistory: () => client.call(endpoints.garminHistory),
    startGarminHistory: (request) => client.call(endpoints.garminHistoryStart, { body: request }),
    changeGarminHistory: (action) =>
      client.call(
        { pause: endpoints.garminHistoryPause, resume: endpoints.garminHistoryResume, cancel: endpoints.garminHistoryCancel }[action],
      ),
    getMetricsCatalog: () => client.call(endpoints.metricsCatalog),
    getMetricsScreen: (screen, { date } = {}) => client.call(endpoints.metricsScreen(screen), { searchParams: { date } }),
    getMetricTrend: ({ metric, range, bucket, end }) =>
      client.call(endpoints.metricsTrend, { searchParams: { metric, range: String(range), bucket, end } }),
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
    getJournalItems: async () => (await client.call(journalEndpoints.items)).items,
    createJournalItem: (request) => client.call(journalEndpoints.createItem, { body: request }),
    updateJournalItem: (id, request) => client.call(journalEndpoints.updateItem(id), { body: request }),
    reorderJournalItems: (request) => client.call(journalEndpoints.reorderItems, { body: request }),
    archiveJournalItem: (id) => client.call(journalEndpoints.archiveItem(id)),
    getJournalSettings: () => client.call(journalEndpoints.settings),
    saveJournalSettings: (request) => client.call(journalEndpoints.saveSettings, { body: request }),
    getJournalDays: async ({ from, to }) => (await client.call(journalEndpoints.days, { searchParams: { from, to } })).days,
    getJournalDay: (date) => client.call(journalEndpoints.day(date)),
    saveJournalDay: (date, request) => client.call(journalEndpoints.saveDay(date), { body: request }),
    skipJournalDay: (date) => client.call(journalEndpoints.skipDay(date)),
    getJournalSuggestion: async (date) => {
      try {
        return await client.call(journalEndpoints.suggestion(date));
      } catch (error) {
        // 404: chưa có ngày nào đã điền trước ngày này, không phải lỗi.
        if (isApiClientError(error) && error.status === 404) return null;
        throw error;
      }
    },
    getJournalPrompt: () => client.call(journalEndpoints.prompt),
    getAiSettings: () => client.call(endpoints.aiSettings),
    saveAiConsent: (request) => client.call(endpoints.aiConsent, { body: request }),
    saveAiKey: (request) => client.call(endpoints.saveAiKey, { body: request }),
    updateAiKeyModel: (request) => client.call(endpoints.updateAiKeyModel, { body: request }),
    deleteAiKey: () => client.call(endpoints.deleteAiKey),
    getAiCoachProfile: () => client.call(endpoints.aiCoachProfile),
    saveAiCoachProfile: (profile) => client.call(endpoints.saveAiCoachProfile, { body: profile }),
    getAiMemories: async () => (await client.call(endpoints.aiMemories)).memories,
    deleteAiMemory: (id) => client.call(endpoints.deleteAiMemory(id)),
    requestAiAdvice: (request, { signal } = {}) => client.call(endpoints.aiAdvice, { body: request, signal }),
  };
}
