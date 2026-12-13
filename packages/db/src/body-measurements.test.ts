import { describe, expect, it } from "vitest";
import { bmiOf, mergeBodyByDate, mergeLatestBody, withDerivedBmi, type BodyMeasurementRow } from "./body-measurements.js";

const empty = {
  weightKg: null,
  bmi: null,
  bodyFatPct: null,
  bodyWaterPct: null,
  boneMassKg: null,
  muscleMassKg: null,
  visceralFat: null,
  metabolicAge: null,
  physiqueRating: null,
};
const row = (source: string, measureDate: string, values: Partial<BodyMeasurementRow>): BodyMeasurementRow => ({
  ...empty,
  source,
  measureDate,
  ...values,
});

describe("mergeLatestBody", () => {
  it("lấy từng chỉ số từ lần đo mới nhất có số, ghi nguồn và ngày", () => {
    const merged = mergeLatestBody([
      row("manual", "2026-12-05", { weightKg: 68.4, bodyFatPct: 22.5, muscleMassKg: 49.8 }),
      row("garmin", "2026-12-10", { weightKg: 69.1 }),
    ]);
    expect(merged.weightKg).toEqual({ value: 69.1, source: "garmin", measureDate: "2026-12-10" });
    expect(merged.bodyFatPct).toEqual({ value: 22.5, source: "manual", measureDate: "2026-12-05" });
    expect(merged.boneMassKg).toBeUndefined();
  });

  it("hai nguồn cùng ngày thì lần khám tự nhập thắng", () => {
    const merged = mergeLatestBody([
      row("garmin", "2026-12-05", { weightKg: 69.1, bodyFatPct: 21 }),
      row("manual", "2026-12-05", { weightKg: 68.4 }),
    ]);
    expect(merged.weightKg).toEqual({ value: 68.4, source: "manual", measureDate: "2026-12-05" });
    expect(merged.bodyFatPct?.source).toBe("garmin");
  });
});

describe("mergeBodyByDate", () => {
  it("mỗi ngày một dòng, tăng dần", () => {
    const days = mergeBodyByDate([
      row("garmin", "2026-12-10", { weightKg: 69.1 }),
      row("garmin", "2026-12-05", { weightKg: 69.0 }),
      row("manual", "2026-12-05", { weightKg: 68.4 }),
    ]);
    expect(days.map((d) => [d.date, d.merged.weightKg?.value])).toEqual([
      ["2026-12-05", 68.4],
      ["2026-12-10", 69.1],
    ]);
  });
});

describe("BMI của lần khám", () => {
  it("tính từ cân nặng và chiều cao, một chữ số thập phân", () => {
    expect(bmiOf(68.4, 172)).toBe(23.1);
    expect(bmiOf(68.4, null)).toBeNull();
  });

  it("chỉ tính cho dòng manual chưa có BMI", () => {
    expect(withDerivedBmi(row("manual", "2026-12-05", { weightKg: 68.4 }), 172).bmi).toBe(23.1);
    expect(withDerivedBmi(row("garmin", "2026-12-05", { weightKg: 68.4 }), 172).bmi).toBeNull();
  });
});

