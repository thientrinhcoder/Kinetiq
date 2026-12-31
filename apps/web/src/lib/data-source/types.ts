import type {
  AiAdviceRequest,
  AiCoachProfile,
  AiMemory,
  AiSettings,
  DayAdvice,
  PatchAiKeyRequest,
  PutAiConsentRequest,
  PutAiKeyRequest,
  AdviceWindow,
  ActivityDetail,
  ConnectionCheckResult,
  CreateLabResultsRequest,
  ExtractLabResultsResponse,
  GarminConnectRequest,
  GarminHistory,
  HistoryLoadRequest,
  HealthResponse,
  CreateJournalItemRequest,
  JournalDay,
  JournalItem,
  JournalPrompt,
  JournalSettings,
  PutJournalDayRequest,
  PutJournalSettingsRequest,
  ReorderJournalItemsRequest,
  UpdateJournalItemRequest,
  MetricCatalogResponse,
  MetricCode,
  MetricScreen,
  MetricScreenResponseMap,
  LabExtractStatusResponse,
  LabResult,
  ManualBodyMeasurement,
  UpsertBodyMeasurementRequest,
  Profile,
  SourceConnection,
  SyncRequest,
  SyncRun,
  SyncStatus,
  TodayResponse,
  TrendBucket,
  TrendRange,
  TrendResponse,
  UpdateLabResultRequest,
  UpdateProfileRequest,
} from "@kinetiq/contracts";

/** Tham số xu hướng; `end` dạng `YYYY-MM-DD`, bỏ trống là hôm nay giờ Việt Nam. */
export interface MetricTrendQuery {
  metric: MetricCode;
  range: TrendRange;
  /** Kỳ gộp; bỏ trống thì khoảng ngắn theo ngày, khoảng dài do API chọn. */
  bucket?: TrendBucket;
  end?: string;
}

/**
 * Giao diện dữ liệu duy nhất mà màn hình được gọi. Màn hình không biết dữ liệu đến từ
 * fixture hay API thật; lỗi luôn là `ApiClientError` từ `@/lib/api`.
 */
export interface DataSource {
  getHealth(): Promise<HealthResponse>;
  /**
   * `date` dạng `YYYY-MM-DD`; bỏ trống là hôm nay theo giờ của người dùng. `window` chọn khung lời khuyên
   * (`advice`), bỏ trống là khung hiện tại; khung chưa tới thì API trả 400 với `details[0].path = "window"`.
   */
  getToday(options?: { date?: string; window?: AdviceWindow }): Promise<TodayResponse>;
  /** "Đồng bộ ngay" (`POST /api/sync`). Bấm trong thời gian chờ ném `ApiClientError` `rate_limited` kèm `retryAfterSec`. */
  requestSync(request?: SyncRequest): Promise<SyncRun>;
  /** Trạng thái đồng bộ hiện tại (`GET /api/sync/status`): lần chạy mới nhất, mốc "Cập nhật lúc", thời gian chờ. */
  getSyncStatus(): Promise<SyncStatus>;
  /** Một lần đồng bộ (`GET /api/sync/:runId`), để hỏi lại tới khi `succeeded` hoặc `failed`. */
  getSyncRun(runId: string): Promise<SyncRun>;
  /** Trạng thái kết nối Garmin của người đang đăng nhập (`GET /api/sources/garmin`). Không chứa key. */
  getGarminConnection(): Promise<SourceConnection>;
  /**
   * Lưu key mới rồi kiểm tra ngay (`PUT /api/sources/garmin`). Key sai là kết quả `ok = false`,
   * không phải lỗi ném ra. Nơi gọi không được giữ key sau khi hàm trả.
   */
  connectGarmin(request: GarminConnectRequest): Promise<ConnectionCheckResult>;
  /** "Kiểm tra kết nối" với key đang lưu (`POST /api/sources/garmin/check`). */
  checkGarminConnection(): Promise<ConnectionCheckResult>;
  /** Ngắt kết nối, xoá key đã lưu (`DELETE /api/sources/garmin`). */
  disconnectGarmin(): Promise<void>;
  /** Lịch sử Garmin đã có và tiến độ nạp thêm (`GET /api/sources/garmin/history`). */
  getGarminHistory(): Promise<GarminHistory>;
  /** Bắt đầu nạp dữ liệu cũ hơn (`POST /api/sources/garmin/history`); chỉ gọi khi người dùng bấm. */
  startGarminHistory(request: HistoryLoadRequest): Promise<GarminHistory>;
  /** Tạm dừng, nạp tiếp hoặc huỷ (`POST /api/sources/garmin/history/{pause,resume,cancel}`). */
  changeGarminHistory(action: "pause" | "resume" | "cancel"): Promise<GarminHistory>;
  /** Danh mục chỉ số (`GET /api/metrics/catalog`). */
  getMetricsCatalog(): Promise<MetricCatalogResponse>;
  /** Một màn của tab Chỉ số (`GET /api/metrics/:screen?date=`); `date` bỏ trống là hôm nay. */
  getMetricsScreen<S extends MetricScreen>(screen: S, options?: { date?: string }): Promise<MetricScreenResponseMap[S]>;
  /** Xu hướng 7/30/90/365 ngày hoặc tất cả của một chỉ số (`GET /api/metrics/trend`). */
  getMetricTrend(query: MetricTrendQuery): Promise<TrendResponse>;
  /** Chi tiết một hoạt động (`GET /api/activities/:id`); không có thì ném `ApiClientError` 404. */
  getActivityDetail(activityId: string): Promise<ActivityDetail>;
  /** Hồ sơ sức khoẻ của người đang đăng nhập (`GET /api/me/profile`); chưa lưu lần nào thì mọi trường trống. */
  getProfile(): Promise<Profile>;
  /**
   * Lưu các trường đã đổi (`PUT /api/me/profile`) và trả hồ sơ sau khi lưu. Lỗi 400 mang `details[]` theo
   * `path` với câu tiếng Việt hiển thị được; 503 nghĩa là hồ sơ chưa đổi.
   */
  updateProfile(request: UpdateProfileRequest): Promise<Profile>;
  /** Lần khám tự nhập số đo cơ thể (`GET /api/me/body-measurements`), mới nhất trước. */
  getBodyMeasurements(): Promise<ManualBodyMeasurement[]>;
  /**
   * Thêm hoặc thay lần khám của ngày `date` (`PUT /api/me/body-measurements/:date`). Lỗi 400 mang `details[]`
   * theo trường với câu tiếng Việt; 503 nghĩa là lần khám chưa đổi.
   */
  saveBodyMeasurement(date: string, request: UpsertBodyMeasurementRequest): Promise<ManualBodyMeasurement>;
  /** Xoá lần khám của ngày `date` (`DELETE /api/me/body-measurements/:date`); 404 khi không còn. */
  deleteBodyMeasurement(date: string): Promise<void>;
  /** Kết quả xét nghiệm của người đang đăng nhập (`GET /api/me/lab-results`), ngày khám mới nhất trước. */
  getLabResults(): Promise<LabResult[]>;
  /**
   * Thêm một lần khám nhiều dòng (`POST /api/me/lab-results`) và trả các dòng đã lưu. Lỗi 400 mang
   * `details[]` có `path` dạng `items.2.value` và câu tiếng Việt hiển thị được; lỗi khác thì chưa lưu dòng nào.
   */
  createLabResults(request: CreateLabResultsRequest): Promise<LabResult[]>;
  /** Sửa một dòng (`PATCH /api/me/lab-results/:id`), chỉ gửi trường đã đổi. 404 khi dòng không còn hoặc không phải của mình. */
  updateLabResult(id: string, request: UpdateLabResultRequest): Promise<LabResult>;
  /** Xoá một dòng (`DELETE /api/me/lab-results/:id`). 404 khi dòng không còn hoặc không phải của mình. */
  deleteLabResult(id: string): Promise<void>;
  /** Đọc phiếu khám có bật không và số lượt còn lại hôm nay (`GET /api/me/lab-results/extract/status`). */
  getLabExtractStatus(): Promise<LabExtractStatusResponse>;
  /**
   * Gửi một phiếu khám để đọc số (`POST /api/me/lab-results/extract`, kèm đồng ý). Không lưu gì; lỗi 400, 429, 503
   * mang câu tiếng Việt của API. `signal` huỷ yêu cầu (ném `AbortError`), lượt đã tính không được hoàn.
   */
  extractLabResults(upload: LabExtractUpload, options?: { signal?: AbortSignal }): Promise<ExtractLabResultsResponse>;

  // Nhật ký hằng ngày (`/api/me/journal`). Lỗi 400 mang `details[]` theo trường với câu tiếng Việt.
  /** Danh mục nhật ký (`GET /api/me/journal/items`): mục chưa lưu trữ theo `sortOrder`; lần đầu API tạo bộ mục có sẵn. */
  getJournalItems(): Promise<JournalItem[]>;
  /** Thêm mục riêng (`POST /api/me/journal/items`); quá 60 mục ném 409. */
  createJournalItem(request: CreateJournalItemRequest): Promise<JournalItem>;
  /** Sửa một phần (`PATCH /api/me/journal/items/:id`): bật, tắt, liều mặc định, đơn vị, riêng tư, tên mục riêng. */
  updateJournalItem(id: string, request: UpdateJournalItemRequest): Promise<JournalItem>;
  /** Sắp xếp lại cả danh mục theo danh sách id (`PUT /api/me/journal/items/order`). */
  reorderJournalItems(request: ReorderJournalItemsRequest): Promise<void>;
  /** Lưu trữ mục riêng (`DELETE /api/me/journal/items/:id`); mục có sẵn ném 409. */
  archiveJournalItem(id: string): Promise<void>;
  /** Giờ nhắc và tự hiện form (`GET /api/me/journal/settings`). */
  getJournalSettings(): Promise<JournalSettings>;
  /** Thay cả hai cài đặt (`PUT /api/me/journal/settings`). */
  saveJournalSettings(request: PutJournalSettingsRequest): Promise<JournalSettings>;
  /** Lịch sử (`GET /api/me/journal/days?from&to`), mỗi ngày một phần tử, ngày chưa ghi là `empty`. */
  getJournalDays(range: { from: string; to: string }): Promise<JournalDay[]>;
  /** Một ngày (`GET /api/me/journal/days/:date`). */
  getJournalDay(date: string): Promise<JournalDay>;
  /** Ghi cả ngày trong một request (`PUT /api/me/journal/days/:date`); mảng rỗng vẫn là ngày `filled`. */
  saveJournalDay(date: string, request: PutJournalDayRequest): Promise<JournalDay>;
  /** Bỏ qua ngày (`POST /api/me/journal/days/:date/skip`); ngày đã điền ném 409. */
  skipJournalDay(date: string): Promise<void>;
  /**
   * Ngày gần nhất trước `date` đã điền, chỉ giữ mục đang bật (`GET /api/me/journal/days/:date/suggestion`).
   * `null` khi chưa có ngày nào đã điền (API trả 404).
   */
  getJournalSuggestion(date: string): Promise<JournalDay | null>;
  /** Lời nhắc theo giờ máy chủ (`GET /api/me/journal/prompt`): form tối, điền bù hoặc `null`. */
  getJournalPrompt(): Promise<JournalPrompt>;

  // Trợ lý AI (`/api/me/ai`). Lỗi mang `aiCode` khi API nói rõ lý do.
  /** Nguồn AI, khoá riêng (chỉ bốn ký tự cuối), sự đồng ý và lượt hỏi hôm nay (`GET /api/me/ai/settings`). */
  getAiSettings(): Promise<AiSettings>;
  /** Lưu sự đồng ý (`PUT /api/me/ai/consent`); `version` là bản thông báo người dùng vừa đọc. */
  saveAiConsent(request: PutAiConsentRequest): Promise<AiSettings>;
  /** Kiểm tra khoá với hãng rồi lưu (`PUT /api/me/ai/key`); hỏng thì khoá cũ còn nguyên. Nơi gọi không giữ khoá sau khi hàm trả. */
  saveAiKey(request: PutAiKeyRequest): Promise<AiSettings>;
  /** Đổi mô hình mà không nhập lại khoá (`PATCH /api/me/ai/key`). */
  updateAiKeyModel(request: PatchAiKeyRequest): Promise<AiSettings>;
  /** Xoá khoá riêng (`DELETE /api/me/ai/key`). */
  deleteAiKey(): Promise<AiSettings>;
  /** Mục tiêu và cách xưng hô (`GET`, `PUT /api/me/ai/profile`). */
  getAiCoachProfile(): Promise<AiCoachProfile>;
  saveAiCoachProfile(profile: AiCoachProfile): Promise<AiCoachProfile>;
  /** Điều trợ lý ghi nhớ (`GET /api/me/ai/memories`). */
  getAiMemories(): Promise<AiMemory[]>;
  deleteAiMemory(id: string): Promise<void>;
  /**
   * Viết nhận định AI cho khung hiện tại (`POST /api/me/ai/advice`). Không viết được vẫn trả bản luật với lý do ở
   * `aiStatus`; `force` (Viết lại) luôn tốn một lượt, hỏng thì trả lại nhận định cũ. `signal` huỷ yêu cầu.
   */
  requestAiAdvice(request: AiAdviceRequest, options?: { signal?: AbortSignal }): Promise<DayAdvice>;
}

/** Tệp phiếu khám đã chuẩn bị ở trình duyệt (ảnh JPEG đã thu nhỏ, hoặc PDF nguyên tệp). */
export interface LabExtractUpload {
  file: Blob;
  fileName: string;
}
