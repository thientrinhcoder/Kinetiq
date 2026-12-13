import { describe, expect, it } from "vitest";
import { GARMIN_WINDOW_ENDPOINTS } from "./endpoints.js";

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

describe("GARMIN_WINDOW_ENDPOINTS: vo2max", () => {
  const vo2max = GARMIN_WINDOW_ENDPOINTS.find((e) => e.key === "vo2max");

  it("là endpoint khoảng ngày đặt ngày đầu rồi ngày cuối vào đường dẫn, phục vụ daily_vo2max", () => {
    expect(vo2max?.feeds).toEqual(["daily_vo2max"]);
    expect(vo2max?.shape.kind).toBe("range");
    if (vo2max?.shape.kind !== "range") return;
    expect(vo2max.shape.build("2026-11-01", "2026-11-14")).toBe("/metrics-service/metrics/maxmet/daily/2026-11-01/2026-11-14");
  });

  it("key endpoint là duy nhất", () => {
    const keys = GARMIN_WINDOW_ENDPOINTS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("GARMIN_WINDOW_ENDPOINTS: fitness-age", () => {
  const fitnessAge = GARMIN_WINDOW_ENDPOINTS.find((e) => e.key === "fitness-age");

  it("là endpoint một lời gọi cho ngày cuối, đặt ngày vào đường dẫn, phục vụ daily_fitness_age và là endpoint phụ", () => {
    expect(fitnessAge?.feeds).toEqual(["daily_fitness_age"]);
    expect(fitnessAge?.optional).toBe(true);
    expect(fitnessAge?.shape.kind).toBe("end-day");
    if (fitnessAge?.shape.kind !== "end-day") return;
    expect(fitnessAge.shape.build("2026-12-13")).toBe("/fitnessage-service/fitnessage/v2/2026-12-13");
  });

  it("chỉ vo2max và fitness-age là endpoint phụ", () => {
    expect(GARMIN_WINDOW_ENDPOINTS.filter((e) => e.optional).map((e) => e.key)).toEqual(["vo2max", "fitness-age"]);
  });
});
