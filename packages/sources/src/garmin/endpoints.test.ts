import { describe, it } from "vitest";

describe("GARMIN_WINDOW_ENDPOINTS", () => {
  it.todo("chỉ gồm endpoint phục vụ daily_metrics, sleeps, hr_samples, activities");
  it.todo("đường dẫn trùng với danh mục đã chạy thật trong tools/garmin-spike/garmin-endpoints.ts");
  it.todo("endpoint khoảng ngày đặt startDate, endDate đúng thứ tự");
  it.todo("endpoint theo ngày đặt đúng ngày YYYY-MM-DD vào đường dẫn hoặc query");
  it.todo("activities-search đặt start là offset và limit là cỡ trang");
  it.todo("key endpoint là duy nhất và khớp giá trị cột raw_payloads.endpoint");
});
