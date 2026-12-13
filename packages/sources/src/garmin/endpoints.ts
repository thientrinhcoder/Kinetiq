// Endpoint Garmin Connect Personal API mà Kinetiq cần cho bảng chuẩn hoá.
// Đường dẫn lấy từ tools/garmin-spike/garmin-endpoints.ts (đã chạy với Garmin thật, 14/11/2026).
// Không có `download-service` (tệp FIT, chuỗi GPS): Kinetiq không tải đường chạy hay toạ độ.

import { earliestCycleStart } from "./normalize-body.js";

export const GARMIN_DEFAULT_BASE_URL = "https://personal.connectapi.garmin.com";
export const GARMIN_TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";

/** Số hoạt động mỗi trang khi tìm theo khoảng ngày. */
export const ACTIVITY_PAGE_SIZE = 50;
/** Chặn vòng lặp phân trang nếu nguồn trả sai. */
export const ACTIVITY_MAX_PAGES = 20;
/** `stats/stress/daily` trả 400 với khoảng 30 ngày, nhận khoảng 7 ngày (spike 14/11/2026). */
export const DAILY_STRESS_MAX_DAYS = 7;

export type GarminEndpointKey =
  | "daily-summaries"
  | "daily-stress"
  | "body-battery"
  | "sleep-daily"
  | "sleep-summaries"
  | "hrv-daily"
  | "heart-rate-daily"
  | "spo2-daily"
  | "activities-search"
  | "activity-detail"
  | "heart-rate-zones"
  | "vo2max"
  | "fitness-age"
  | "weight"
  | "menstrual-summary";

export type GarminEndpointShape =
  /**
   * Một lời gọi cho cả khoảng ngày; `maxDays` thì chia khoảng thành các cửa sổ liền nhau không quá
   * `maxDays` ngày, mỗi cửa sổ một lời gọi và một payload.
   */
  | { kind: "range"; build: (start: string, end: string) => string; maxDays?: number }
  /** Một lời gọi mỗi ngày. */
  | { kind: "per-day"; build: (date: string) => string }
  /** Một lời gọi mỗi trang cho cả khoảng; các trang gộp thành một payload mảng. */
  | { kind: "paged-range"; build: (start: string, end: string, offset: number, limit: number) => string }
  /**
   * Trạng thái tại một ngày (tuổi thể lực, chu kỳ hiện tại): gọi với ngày cuối của khoảng; 204 hoặc rỗng
   * là không có dữ liệu, không có payload. Không có `coveredFrom`: một lời gọi, payload mang cửa sổ của
   * lần kéo. Có `coveredFrom` (ngày sớm nhất payload mô tả, ví dụ ngày đầu chu kỳ): payload mang cửa sổ
   * `[max(from, coveredFrom), ngày đã hỏi]`; còn ngày trước đó trong khoảng thì hỏi tiếp ngày
   * `coveredFrom − 1`, tối đa `SAMPLE_MAX_STEPS` lời gọi.
   */
  | { kind: "sample"; build: (date: string) => string; coveredFrom?: (payload: unknown) => string | null }
  /**
   * Endpoint tĩnh, không theo ngày (cấu hình hiện tại của người dùng trên nguồn): một lời gọi mỗi lần
   * đồng bộ. Payload mang cửa sổ là ngày giờ Việt Nam lúc kéo, nên đồng bộ lại cùng ngày ghi đè đúng một
   * dòng `raw_payloads`, mỗi ngày đồng bộ giữ một bản chụp.
   */
  | { kind: "static"; build: () => string }
  /**
   * Chi tiết từng buổi tập của `activities-search` cùng lần kéo, chỉ cho buổi chưa có chi tiết. Mỗi buổi
   * một payload, `endpoint` là `activity-detail:<activityId>` (khoá `raw_payloads` có `endpoint` nên
   * nhiều buổi cùng ngày không đè nhau), cửa sổ là ngày bắt đầu buổi tập.
   */
  | { kind: "per-activity"; build: (activityId: string) => string };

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

/** Số lời gọi tối đa của một endpoint `sample` có `coveredFrom` trong một lần kéo (30 ngày ≈ 2 chu kỳ). */
export const SAMPLE_MAX_STEPS = 4;

/** Tiền tố `raw_payloads.endpoint` của bản thô chi tiết buổi tập. */
export const ACTIVITY_DETAIL_ENDPOINT_PREFIX = "activity-detail:";

/** `raw_payloads.endpoint` của chi tiết một buổi tập. */
export const activityDetailEndpoint = (activityId: string): string => `${ACTIVITY_DETAIL_ENDPOINT_PREFIX}${activityId}`;

/** Mã buổi tập trong `raw_payloads.endpoint` dạng `activity-detail:<id>`; endpoint khác trả null. */
export function activityIdOfDetailEndpoint(endpoint: string): string | null {
  if (!endpoint.startsWith(ACTIVITY_DETAIL_ENDPOINT_PREFIX)) return null;
  const id = endpoint.slice(ACTIVITY_DETAIL_ENDPOINT_PREFIX.length);
  return /^\d+$/.test(id) ? id : null;
}

export const GARMIN_WINDOW_ENDPOINTS: readonly GarminEndpoint[] = [
  {
    // Bước chân, tầng, quãng đường, calo, phút cường độ và mục tiêu, stress, Body Battery, nước, nhịp thở,
    // nhịp tim nghỉ/thấp/cao theo ngày.
    key: "daily-summaries",
    feeds: ["daily_metrics"],
    shape: {
      kind: "range",
      build: (s, e) => `/usersummary-service/v2/dailysummaries?startDate=${s}&endDate=${e}`,
    },
  },
  {
    // Stress trung bình và thời gian theo mức (giây): dự phòng khi `daily-summaries` thiếu.
    key: "daily-stress",
    feeds: ["daily_metrics"],
    shape: {
      kind: "range",
      maxDays: DAILY_STRESS_MAX_DAYS,
      build: (s, e) => `/usersummary-service/stats/stress/daily/${s}/${e}`,
    },
  },
  {
    // Chuỗi Body Battery trong ngày (thưa, khoảng 6 điểm), nạp/tiêu, sự kiện.
    key: "body-battery",
    feeds: ["day_series", "daily_metrics"],
    shape: {
      kind: "range",
      build: (s, e) => `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${s}&endDate=${e}`,
    },
  },
  {
    // Giai đoạn ngủ, giờ ngủ, ngủ trưa, Sleep Score, SpO2, nhịp thở, nhịp tim, stress khi ngủ; nhu cầu ngủ
    // và nhịp sinh học của Garmin.
    key: "sleep-daily",
    feeds: ["sleeps", "daily_metrics"],
    shape: { kind: "per-day", build: (d) => `/sleep-service/sleep/dailySleep?date=${d}` },
  },
  {
    // Từng giấc ngủ trưa (`dailyNapDTOS[]`: giờ bắt đầu, kết thúc) của mỗi ngày trong khoảng; `sleep-daily`
    // chỉ có tổng `napTimeSeconds`. Nhận khoảng 30 ngày (spike 14/11/2026).
    key: "sleep-summaries",
    feeds: ["day_series"],
    shape: {
      kind: "range",
      build: (s, e) => `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${s}&endDate=${e}`,
    },
  },
  {
    // HRV đêm, cao nhất 5 phút, trung bình tuần, khoảng nền, trạng thái, chuỗi 5 phút.
    key: "hrv-daily",
    feeds: ["daily_metrics", "day_series"],
    shape: { kind: "per-day", build: (d) => `/hrv-service/hrv/${d}` },
  },
  {
    // Chuỗi nhịp tim 2 phút/mẫu, nhịp tim nghỉ và trung bình 7 ngày, mốc nhịp cao bất thường.
    key: "heart-rate-daily",
    feeds: ["hr_samples", "daily_metrics", "day_series"],
    shape: { kind: "per-day", build: (d) => `/wellness-service/wellness/dailyHeartRate?date=${d}` },
  },
  {
    // SpO2 trung bình, thấp nhất, gần nhất, khi ngủ, 7 ngày; trung bình theo giờ.
    key: "spo2-daily",
    feeds: ["daily_metrics", "day_series"],
    shape: { kind: "per-day", build: (d) => `/wellness-service/wellness/daily/spo2acclimation/${d}` },
  },
  {
    // Buổi tập kèm thời gian theo vùng nhịp tim (`hrTimeInZone_1..5`) và phần lớn trường chi tiết.
    key: "activities-search",
    feeds: ["activities", "activity_details"],
    shape: {
      kind: "paged-range",
      build: (s, e, offset, limit) =>
        `/activitylist-service/activities/search/activities?start=${offset}&limit=${limit}&startDate=${s}&endDate=${e}`,
    },
  },
  {
    // `summaryDTO` (nhịp thấp nhất, sức bền, tải va chạm, nhiệt độ, nhịp hồi phục, RPE) và `splitSummaries`.
    key: "activity-detail",
    feeds: ["activity_details"],
    shape: { kind: "per-activity", build: (id) => `/activity-service/activity/${id}` },
  },
  {
    // HRmax, nhịp nghỉ, LTHR, cách chia vùng và mốc dưới năm vùng nhịp tim người dùng đặt trên Garmin.
    key: "heart-rate-zones",
    feeds: ["source_hr_profiles"],
    shape: { kind: "static", build: () => "/biometric-service/heartRateZones/v2" },
  },
  {
    // VO2 max theo ngày cập nhật (`generic`, `cycling`).
    key: "vo2max",
    feeds: ["fitness_metrics"],
    optional: true,
    shape: { kind: "range", build: (s, e) => `/metrics-service/metrics/maxmet/daily/${s}/${e}` },
  },
  {
    // Tuổi thể lực và thành phần tại ngày cuối của lần kéo.
    key: "fitness-age",
    feeds: ["fitness_metrics"],
    optional: true,
    shape: { kind: "sample", build: (d) => `/fitnessage-service/fitnessage/v2/${d}` },
  },
  {
    // Cân nặng và thành phần cơ thể theo ngày (khối lượng tính bằng gam).
    key: "weight",
    feeds: ["body_measurements"],
    shape: { kind: "range", build: (s, e) => `/weight-service/weight/range/${s}/${e}?includeAll=true` },
  },
  {
    // Chu kỳ kinh nguyệt chứa ngày đã hỏi; lùi theo ngày đầu chu kỳ để phủ cả khoảng. 204 khi tài khoản
    // không theo dõi chu kỳ.
    key: "menstrual-summary",
    feeds: ["cycle_days"],
    shape: {
      kind: "sample",
      build: (d) => `/periodichealth-service/menstrualcycle/summary/${d}`,
      coveredFrom: earliestCycleStart,
    },
  },
];
