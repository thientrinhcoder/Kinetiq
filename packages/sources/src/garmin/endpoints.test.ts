import { describe, expect, it } from "vitest";
import { GARMIN_WINDOW_ENDPOINTS } from "./endpoints.js";

describe("GARMIN_WINDOW_ENDPOINTS", () => {
  it.todo("chỉ gồm endpoint phục vụ chín bảng chuẩn hoá và source_hr_profiles");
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

describe("GARMIN_WINDOW_ENDPOINTS: chỉ số mở rộng", () => {
  it.todo("daily-stress dạng khoảng có maxDays = 7, đường dẫn /usersummary-service/stats/stress/daily/{s}/{e}");
  it.todo("body-battery, vo2max, weight là endpoint khoảng; spo2-daily theo ngày");
  it.todo("fitness-age và menstrual-summary dạng sample, gọi với ngày cuối của khoảng");
  it.todo("menstrual-summary có coveredFrom trả ngày đầu chu kỳ sớm nhất của payload");
  it.todo("activity-detail dạng per-activity, đường dẫn /activity-service/activity/{id}");
});

describe("activityDetailEndpoint, activityIdOfDetailEndpoint", () => {
  it.todo("activityDetailEndpoint('24900000001') là 'activity-detail:24900000001'");
  it.todo("activityIdOfDetailEndpoint đảo lại đúng mã; endpoint khác hoặc mã rỗng trả null");
});

describe("GARMIN_WINDOW_ENDPOINTS: sleep-summaries", () => {
  it.todo("sleep-summaries dạng khoảng không chia cửa sổ, đường dẫn /sleep-service/sleep/dailySleepSummariesByDate?startDate={s}&endDate={e}, phục vụ day_series");
  it.todo("key sleep-summaries và đường dẫn trùng tools/garmin-spike/garmin-endpoints.ts");
});

describe("GARMIN_WINDOW_ENDPOINTS: endpoint phụ", () => {
  it("chỉ vo2max và fitness-age là endpoint phụ, key endpoint là duy nhất", () => {
    expect(GARMIN_WINDOW_ENDPOINTS.filter((e) => e.optional).map((e) => e.key)).toEqual(["vo2max", "fitness-age"]);
    const keys = GARMIN_WINDOW_ENDPOINTS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("vo2max là endpoint khoảng ngày đặt ngày đầu rồi ngày cuối vào đường dẫn, phục vụ fitness_metrics", () => {
    const vo2max = GARMIN_WINDOW_ENDPOINTS.find((e) => e.key === "vo2max");
    expect(vo2max?.feeds).toEqual(["fitness_metrics"]);
    expect(vo2max?.shape.kind).toBe("range");
    if (vo2max?.shape.kind !== "range") return;
    expect(vo2max.shape.build("2026-11-01", "2026-11-14")).toBe("/metrics-service/metrics/maxmet/daily/2026-11-01/2026-11-14");
  });

  it("fitness-age là endpoint một lời gọi cho ngày cuối, đặt ngày vào đường dẫn, phục vụ fitness_metrics", () => {
    const fitnessAge = GARMIN_WINDOW_ENDPOINTS.find((e) => e.key === "fitness-age");
    expect(fitnessAge?.feeds).toEqual(["fitness_metrics"]);
    expect(fitnessAge?.shape.kind).toBe("sample");
    if (fitnessAge?.shape.kind !== "sample") return;
    expect(fitnessAge.shape.build("2026-12-13")).toBe("/fitnessage-service/fitnessage/v2/2026-12-13");
  });
});
