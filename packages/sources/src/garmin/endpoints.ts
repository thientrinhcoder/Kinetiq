// Endpoint Garmin Connect Personal API mà Kinetiq cần cho bảng chuẩn hoá.
// Đường dẫn lấy từ tools/garmin-spike/garmin-endpoints.ts (đã chạy với Garmin thật, 14/11/2026);
// chỉ giữ nhóm phục vụ `daily_metrics`, `sleeps`, `hr_samples`, `activities`, `source_hr_profiles`, `daily_vo2max`, `daily_fitness_age`.

export const GARMIN_DEFAULT_BASE_URL = "https://personal.connectapi.garmin.com";
export const GARMIN_TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";

/** Số hoạt động mỗi trang khi tìm theo khoảng ngày. */
export const ACTIVITY_PAGE_SIZE = 50;
/** Chặn vòng lặp phân trang nếu nguồn trả sai. */
export const ACTIVITY_MAX_PAGES = 20;

export type GarminEndpointKey =
  | "daily-summaries"
  | "sleep-daily"
  | "hrv-daily"
  | "heart-rate-daily"
  | "activities-search"
  | "heart-rate-zones"
  | "vo2max"
  | "fitness-age";

export type GarminEndpointShape =
  /** Một lời gọi cho cả khoảng ngày. */
  | { kind: "range"; build: (start: string, end: string) => string }
  /** Một lời gọi mỗi ngày. */
  | { kind: "per-day"; build: (date: string) => string }
  /** Một lời gọi mỗi trang cho cả khoảng; các trang gộp thành một payload mảng. */
  | { kind: "paged-range"; build: (start: string, end: string, offset: number, limit: number) => string }
  /**
   * Một lời gọi cho ngày cuối của cửa sổ: endpoint trả số mới nhất tính tới ngày hỏi (`fitness-age`), nên gọi
   * từng ngày chỉ lặp lại cùng một số. Payload mang ngày cuối làm cửa sổ.
   */
  | { kind: "end-day"; build: (date: string) => string }
  /**
   * Endpoint tĩnh, không theo ngày (cấu hình hiện tại của người dùng trên nguồn): một lời gọi mỗi lần
   * đồng bộ. Payload mang cửa sổ là ngày giờ Việt Nam lúc kéo, nên đồng bộ lại cùng ngày ghi đè đúng một
   * dòng `raw_payloads`, mỗi ngày đồng bộ giữ một bản chụp.
   */
  | { kind: "static"; build: () => string };

export interface GarminEndpoint {
  key: GarminEndpointKey;
  shape: GarminEndpointShape;
  /** Bảng chuẩn hoá dùng endpoint này (tài liệu cho luồng chuẩn hoá). */
  feeds: readonly string[];
  /**
   * Số phụ, thiếu một lần thì lần đồng bộ sau kéo lại: Garmin lỗi 5xx hay hết giờ thì bỏ qua endpoint này
   * (ghi một cảnh báo; lần đồng bộ vẫn xong với các endpoint còn lại) thay vì làm hỏng cả lần kéo. Khoá sai,
   * hết hạn hay 429 vẫn dừng như thường.
   */
  optional?: boolean;
}

export const GARMIN_WINDOW_ENDPOINTS: readonly GarminEndpoint[] = [
  {
    // Bước chân, phút cường độ, stress (trung bình, cao nhất, thời gian theo mức), Body Battery, nhịp tim
    // nghỉ/thấp/cao theo ngày.
    key: "daily-summaries",
    feeds: ["daily_metrics"],
    shape: {
      kind: "range",
      build: (s, e) => `/usersummary-service/v2/dailysummaries?startDate=${s}&endDate=${e}`,
    },
  },
  {
    // Giai đoạn ngủ, giờ ngủ, ngủ trưa, Sleep Score, SpO2 và nhịp thở khi ngủ.
    key: "sleep-daily",
    feeds: ["sleeps"],
    shape: { kind: "per-day", build: (d) => `/sleep-service/sleep/dailySleep?date=${d}` },
  },
  {
    // HRV đêm (`hrvSummary.lastNightAvg`).
    key: "hrv-daily",
    feeds: ["daily_metrics"],
    shape: { kind: "per-day", build: (d) => `/hrv-service/hrv/${d}` },
  },
  {
    // Chuỗi nhịp tim 2 phút/mẫu và nhịp tim nghỉ.
    key: "heart-rate-daily",
    feeds: ["hr_samples", "daily_metrics"],
    shape: { kind: "per-day", build: (d) => `/wellness-service/wellness/dailyHeartRate?date=${d}` },
  },
  {
    // Buổi tập kèm thời gian theo vùng nhịp tim (`hrTimeInZone_1..5`) và Training Load (`activityTrainingLoad`).
    key: "activities-search",
    feeds: ["activities"],
    shape: {
      kind: "paged-range",
      build: (s, e, offset, limit) =>
        `/activitylist-service/activities/search/activities?start=${offset}&limit=${limit}&startDate=${s}&endDate=${e}`,
    },
  },
  {
    // HRmax, nhịp nghỉ, LTHR và mốc dưới năm vùng nhịp tim người dùng đặt trên Garmin (Spec §3, §6.1).
    key: "heart-rate-zones",
    feeds: ["source_hr_profiles"],
    shape: { kind: "static", build: () => "/biometric-service/heartRateZones/v2" },
  },
  {
    // VO2 max: chỉ có dòng ở ngày Garmin ước lượng lại (`[].generic.{calendarDate, vo2MaxPreciseValue, vo2MaxValue}`).
    key: "vo2max",
    feeds: ["daily_vo2max"],
    optional: true,
    shape: { kind: "range", build: (s, e) => `/metrics-service/metrics/maxmet/daily/${s}/${e}` },
  },
  {
    // Tuổi thể lực (`fitnessAge`, `chronologicalAge`, `previousFitnessAge`, `lastUpdated`): số mới nhất tính tới
    // ngày hỏi, nên chỉ hỏi ngày cuối cửa sổ.
    key: "fitness-age",
    feeds: ["daily_fitness_age"],
    optional: true,
    shape: { kind: "end-day", build: (d) => `/fitnessage-service/fitnessage/v2/${d}` },
  },
];
