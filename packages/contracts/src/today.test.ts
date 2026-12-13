import { describe, expect, it } from "vitest";
import {
  todayAlertFixture,
  todayLearningFixture,
  todayProvisionalFixture,
  todayReadyFixture,
} from "./fixtures/today.js";
import { EnergySchema, GarminSleepScoreSchema, TodayResponseSchema, energyBandOf, garminSleepBandOf } from "./today.js";

describe("today: hợp đồng màn Hôm nay", () => {
  it.todo("chấp nhận ba điểm Hồi phục 0–100, Giấc ngủ 0–100, Strain 0–21 kèm algoVersion");
  it.todo("chấp nhận đúng bốn ô chỉ số: HRV đêm, nhịp tim nghỉ, thời gian ngủ, số bước");
  it.todo("chấp nhận trạng thái \"đang học cơ thể bạn\" với 5/14 ngày và điểm Hồi phục null");
  it.todo("chấp nhận cờ lý do missing_hrv ở Hồi phục khi điểm null; từ chối cờ không có trong danh sách; thiếu trường flags thì lỗi");
  it.todo("chấp nhận khuyến nghị ready kèm driver, câu mở đầu, các mục theo thứ tự và facts có cấu trúc");
  it.todo("chấp nhận khuyến nghị insufficient_data khi chưa có điểm Hồi phục, không có Strain mục tiêu");
  it.todo("chấp nhận cảnh báo hrv_low_streak với chuỗi HRV [58, 52, 49] ms");
  it.todo("chấp nhận hoạt động có strain null khi ngày chưa có điểm Strain");
  it.todo("chấp nhận trạng thái hiệu chỉnh Tạm tính 9/14 ngày");
  it.todo("recoveryZoneOf trả green khi ≥ 67, yellow khi 34–66, red khi ≤ 33");
  it.todo("biên: chấp nhận Hồi phục 0 và 100, Strain 0 và 21, ngày học 14/14");
  it.todo("biên: recoveryZoneOf(67) là green, recoveryZoneOf(66) là yellow, recoveryZoneOf(33) là red");
  it.todo("từ chối Hồi phục 101, Giấc ngủ -1, Strain 21,1");
  it.todo("từ chối vùng hồi phục không khớp điểm, ví dụ 72 điểm mà vùng red");
  it.todo("từ chối số ô chỉ số khác 4 hoặc trùng key");
  it.todo("từ chối daysCollected lớn hơn daysRequired hoặc trạng thái ready khi chưa đủ ngày");
  it.todo("từ chối khuyến nghị ready không có dải Hồi phục hoặc recoveryZone lệch recoveryScore");
  it.todo("từ chối khuyến nghị insufficient_data có driver khác none hoặc có Strain mục tiêu");
  it.todo("từ chối giờ khuyến nghị sai dạng HH:mm, ví dụ 25:70");
  it.todo("từ chối activities không sắp theo startAt hoặc strain 21,5");
  it.todo("từ chối date không đúng dạng YYYY-MM-DD hoặc updatedAt thiếu độ lệch múi giờ");
});

describe("energy: vòng Năng lượng", () => {
  const BOUNDARIES: ReadonlyArray<readonly [number, "full" | "ok" | "low" | "drained"]> = [
    [0, "drained"],
    [25, "drained"],
    [26, "low"],
    [50, "low"],
    [51, "ok"],
    [75, "ok"],
    [76, "full"],
    [100, "full"],
  ];

  it.each(BOUNDARIES)("energyBandOf(%i) là %s", (value, band) => {
    expect(energyBandOf(value)).toBe(band);
  });

  it("các fixture đều mang khối energy hợp lệ; fixture đang học không có số", () => {
    expect(todayReadyFixture.energy.band).toBe("ok");
    expect(todayProvisionalFixture.energy.band).toBe("low");
    expect(todayAlertFixture.energy.band).toBe("drained");
    expect(todayLearningFixture.energy).toMatchObject({ value: null, band: null, asOf: null });
  });

  it("chấp nhận số null kèm band null", () => {
    const parsed = EnergySchema.parse({ value: null, max: null, min: null, band: null, source: "garmin", asOf: null, final: true });
    expect(parsed.band).toBeNull();
  });

  it("từ chối band lệch ngưỡng, số ngoài 0–100 hoặc số thập phân", () => {
    const base = { value: 76, max: 90, min: 20, band: "full", source: "garmin", asOf: null, final: false };
    expect(EnergySchema.safeParse(base).success).toBe(true);
    expect(EnergySchema.safeParse({ ...base, band: "ok" }).success).toBe(false);
    expect(EnergySchema.safeParse({ ...base, value: null }).success).toBe(false);
    expect(EnergySchema.safeParse({ ...base, value: 101, band: "full" }).success).toBe(false);
    expect(EnergySchema.safeParse({ ...base, value: 75.5, band: "ok" }).success).toBe(false);
  });

  it("phản hồi thiếu energy bị từ chối", () => {
    const { energy: _energy, ...rest } = todayReadyFixture;
    expect(TodayResponseSchema.safeParse(rest).success).toBe(false);
  });
});

describe("sleepScore: vòng Giấc ngủ (Sleep Score Garmin)", () => {
  const BOUNDARIES: ReadonlyArray<readonly [number, "excellent" | "good" | "fair" | "poor"]> = [
    [0, "poor"],
    [59, "poor"],
    [60, "fair"],
    [79, "fair"],
    [80, "good"],
    [89, "good"],
    [90, "excellent"],
    [100, "excellent"],
  ];

  it.each(BOUNDARIES)("garminSleepBandOf(%i) là %s", (value, band) => {
    expect(garminSleepBandOf(value)).toBe(band);
  });

  it("các fixture mang khối sleepScore hợp lệ; fixture đang học không có số", () => {
    expect(todayReadyFixture.sleepScore).toEqual({ value: 84, band: "good", source: "garmin" });
    expect(todayProvisionalFixture.sleepScore.band).toBe("fair");
    expect(todayAlertFixture.sleepScore.band).toBe("poor");
    expect(todayLearningFixture.sleepScore).toEqual({ value: null, band: null, source: "garmin" });
  });

  it("từ chối band lệch ngưỡng, số ngoài 0–100, số thập phân hoặc nguồn khác Garmin", () => {
    const base = { value: 80, band: "good", source: "garmin" };
    expect(GarminSleepScoreSchema.safeParse(base).success).toBe(true);
    expect(GarminSleepScoreSchema.safeParse({ ...base, band: "fair" }).success).toBe(false);
    expect(GarminSleepScoreSchema.safeParse({ ...base, value: null }).success).toBe(false);
    expect(GarminSleepScoreSchema.safeParse({ value: null, band: "poor", source: "garmin" }).success).toBe(false);
    expect(GarminSleepScoreSchema.safeParse({ ...base, value: 101, band: "excellent" }).success).toBe(false);
    expect(GarminSleepScoreSchema.safeParse({ ...base, value: 79.5, band: "fair" }).success).toBe(false);
    expect(GarminSleepScoreSchema.safeParse({ ...base, source: "whoop" }).success).toBe(false);
  });

  it("phản hồi thiếu sleepScore bị từ chối", () => {
    const { sleepScore: _sleepScore, ...rest } = todayReadyFixture;
    expect(TodayResponseSchema.safeParse(rest).success).toBe(false);
  });
});
