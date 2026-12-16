import { describe, expect, it } from "vitest";
import { MeasureDateSchema, UpsertBodyMeasurementRequestSchema, vietnamToday } from "./body-measurements.js";
import { ProfileSchema, UpdateProfileRequestSchema } from "./scores.js";

describe("UpsertBodyMeasurementRequestSchema", () => {
  it("nhận một lần khám có cân nặng, tỷ lệ mỡ và khối lượng cơ", () => {
    const body = { weightKg: 68.4, bodyFatPct: 22.5, muscleMassKg: 49.8 };
    expect(UpsertBodyMeasurementRequestSchema.parse(body)).toEqual(body);
  });

  it("cần ít nhất một chỉ số có số", () => {
    expect(UpsertBodyMeasurementRequestSchema.safeParse({}).success).toBe(false);
    expect(UpsertBodyMeasurementRequestSchema.safeParse({ weightKg: null, bodyFatPct: null }).success).toBe(false);
  });

  it("chặn giá trị ngoài khoảng và mỡ nội tạng không nguyên", () => {
    expect(UpsertBodyMeasurementRequestSchema.safeParse({ weightKg: 29.9 }).success).toBe(false);
    expect(UpsertBodyMeasurementRequestSchema.safeParse({ bodyFatPct: 71 }).success).toBe(false);
    expect(UpsertBodyMeasurementRequestSchema.safeParse({ visceralFat: 7.5 }).success).toBe(false);
    expect(UpsertBodyMeasurementRequestSchema.safeParse({ visceralFat: 7 }).success).toBe(true);
  });

  it("không nhận trường lạ như bmi (BMI tính từ chiều cao)", () => {
    expect(UpsertBodyMeasurementRequestSchema.safeParse({ weightKg: 68.4, bmi: 24.2 }).success).toBe(false);
  });
});

describe("MeasureDateSchema", () => {
  it("nhận hôm nay theo giờ Việt Nam, chặn ngày mai", () => {
    const today = vietnamToday();
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    expect(MeasureDateSchema.safeParse(today).success).toBe(true);
    expect(MeasureDateSchema.safeParse(tomorrow).success).toBe(false);
  });

  it("vietnamToday đổi ngày theo giờ Việt Nam, không theo UTC", () => {
    expect(vietnamToday(new Date("2026-12-13T17:30:00Z"))).toBe("2026-12-14");
  });
});

describe("hồ sơ không còn cân nặng", () => {
  it("bỏ weightKg khỏi hồ sơ và từ chối khi cập nhật chỉ có weightKg", () => {
    const profile = ProfileSchema.parse({
      birthYear: 1990,
      sex: "male",
      sleepNeedBaseMin: null,
      heightCm: 172,
      smokingStatus: "never",
      smokingQuitYear: null,
      weeklyIntensityGoalMin: null,
      trainingGoal: "maintain",
      morningTime: "06:25",
    });
    expect("weightKg" in profile).toBe(false);
    expect(UpdateProfileRequestSchema.safeParse({ weightKg: 68 }).success).toBe(false);
  });
});
