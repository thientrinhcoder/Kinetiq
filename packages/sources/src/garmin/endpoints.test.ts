import { describe, it } from "vitest";

describe("GARMIN_WINDOW_ENDPOINTS", () => {
  it.todo("chỉ gồm endpoint phục vụ daily_metrics, sleeps, hr_samples, activities");
  it.todo("đường dẫn trùng với danh mục đã chạy thật trong tools/garmin-spike/garmin-endpoints.ts");
  it.todo("endpoint khoảng ngày đặt startDate, endDate đúng thứ tự");
  it.todo("endpoint theo ngày đặt đúng ngày YYYY-MM-DD vào đường dẫn hoặc query");
  it.todo("activities-search đặt start là offset và limit là cỡ trang");
  it.todo("key endpoint là duy nhất và khớp giá trị cột raw_payloads.endpoint");
});

describe("GARMIN_WINDOW_ENDPOINTS: heart-rate-zones", () => {
  it.todo("có heart-rate-zones dạng static, đường dẫn /biometric-service/heartRateZones/v2, phục vụ source_hr_profiles");
  it.todo("đường dẫn static không phụ thuộc ngày: build() luôn trả cùng một chuỗi");
  it.todo("key heart-rate-zones trùng key trong tools/garmin-spike/garmin-endpoints.ts");
});
