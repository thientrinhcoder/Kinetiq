// Danh mục endpoint của Garmin Connect Personal API.
// Nguồn: client chính thức github.com/garmin/connect-personal-api-python (src/garmin_personal_api/client.py
// và constants.py, Apache-2.0, đọc ngày 14/11/2026). Không thêm endpoint nào ngoài danh sách đó.

export const DEFAULT_BASE_URL = "https://personal.connectapi.garmin.com";
export const TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";

/** Cách gọi một endpoint theo ngày. */
export type CallShape =
  | { kind: "range"; build: (start: string, end: string) => string } // một lần cho cả khoảng
  | { kind: "per-day"; build: (date: string) => string } // một lần mỗi ngày
  | { kind: "sample"; build: (date: string) => string } // một lần, ngày cuối khoảng, chỉ để biết cấu trúc
  | { kind: "static"; build: () => string }; // không phụ thuộc ngày

export interface EndpointSpec {
  key: string; // tên thư mục lưu JSON
  shape: CallShape;
  /** Endpoint thuộc nhóm thử độ sâu lịch sử. */
  historyProbe?: boolean;
}

export const ENDPOINTS: EndpointSpec[] = [
  // Tổng quan ngày, stress, bước chân, nước
  { key: "daily-summaries", historyProbe: true, shape: { kind: "range", build: (s, e) => `/usersummary-service/v2/dailysummaries?startDate=${s}&endDate=${e}` } },
  { key: "daily-stress", shape: { kind: "range", build: (s, e) => `/usersummary-service/stats/stress/daily/${s}/${e}` } },
  { key: "daily-steps", shape: { kind: "range", build: (s, e) => `/usersummary-service/stats/steps/daily/${s}/${e}` } },
  { key: "daily-hydration", shape: { kind: "range", build: (s, e) => `/usersummary-service/stats/hydration/daily/${s}/${e}` } },
  { key: "body-battery", shape: { kind: "range", build: (s, e) => `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${s}&endDate=${e}` } },
  { key: "wellness-activity-summaries", shape: { kind: "range", build: (s, e) => `/wellnessactivity-service/activity/summary/range/${s}/${e}` } },

  // Giấc ngủ
  { key: "sleep-summaries", historyProbe: true, shape: { kind: "range", build: (s, e) => `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${s}&endDate=${e}` } },
  { key: "sleep-daily", historyProbe: true, shape: { kind: "per-day", build: (d) => `/sleep-service/sleep/dailySleep?date=${d}` } },

  // Hồi phục: HRV, nhịp tim, SpO2
  { key: "hrv-summaries", historyProbe: true, shape: { kind: "range", build: (s, e) => `/hrv-service/hrv/daily/${s}/${e}` } },
  { key: "hrv-daily", historyProbe: true, shape: { kind: "per-day", build: (d) => `/hrv-service/hrv/${d}` } },
  { key: "heart-rate-daily", historyProbe: true, shape: { kind: "per-day", build: (d) => `/wellness-service/wellness/dailyHeartRate?date=${d}` } },
  { key: "spo2-daily", shape: { kind: "per-day", build: (d) => `/wellness-service/wellness/daily/spo2acclimation/${d}` } },

  // Thể lực
  { key: "vo2max", shape: { kind: "range", build: (s, e) => `/metrics-service/metrics/maxmet/daily/${s}/${e}` } },
  { key: "fitness-age", shape: { kind: "sample", build: (d) => `/fitnessage-service/fitnessage/v2/${d}` } },
  { key: "heart-rate-zones", shape: { kind: "static", build: () => "/biometric-service/heartRateZones/v2" } },

  // Cơ thể, dinh dưỡng, sức khoẻ phụ nữ
  { key: "weight", shape: { kind: "range", build: (s, e) => `/weight-service/weight/range/${s}/${e}?includeAll=true` } },
  { key: "weight-goals", shape: { kind: "range", build: (s, e) => `/goal-service/goal/user/effective/weightgoal/${s}/${e}` } },
  { key: "food-logs", shape: { kind: "sample", build: (d) => `/nutrition-service/food/logs/${d}` } },
  { key: "menstrual-summary", shape: { kind: "sample", build: (d) => `/periodichealth-service/menstrualcycle/summary/${d}` } },
  { key: "menstrual-dayview", shape: { kind: "sample", build: (d) => `/periodichealth-service/menstrualcycle/dayview/${d}?todayDate=${d}` } },

  // Hồ sơ và loại hoạt động
  { key: "profile-settings", shape: { kind: "static", build: () => "/userprofile-service/userprofile/settings" } },
  { key: "activity-types", shape: { kind: "static", build: () => "/activity-service/activity/activityTypes/simple" } },
];

/** Hoạt động: tìm theo khoảng ngày rồi lấy chi tiết từng hoạt động. */
export const activitySearchPath = (start: string, end: string, offset: number, limit: number): string =>
  `/activitylist-service/activities/search/activities?start=${offset}&limit=${limit}&startDate=${start}&endDate=${end}`;
export const activityDetailPath = (id: number): string => `/activity-service/activity/${id}`;
export const activityWorkoutsPath = (id: number): string => `/activity-service/activity/${id}/workouts`;
export const activityFilePath = (id: number): string => `/download-service/files/activity/${id}`;
