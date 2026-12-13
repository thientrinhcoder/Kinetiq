import { describe, expect, it } from "vitest";
import { bodyWeightOnDay, dayNumber } from "./day-index.js";

describe("bodyWeightOnDay", () => {
  const weights = [
    { date: "2026-12-01", kg: 70 },
    { date: "2026-12-05", kg: 68.4 },
  ];

  it("Strain mỗi ngày dùng lần cân mới nhất không sau ngày đó", () => {
    expect(bodyWeightOnDay(weights, dayNumber("2026-11-30"))).toBeNull();
    expect(bodyWeightOnDay(weights, dayNumber("2026-12-04"))).toBe(70);
    expect(bodyWeightOnDay(weights, dayNumber("2026-12-05"))).toBe(68.4);
    expect(bodyWeightOnDay(weights, dayNumber("2026-12-06"))).toBe(68.4);
  });

  it("bỏ lần cân không dương hoặc không hữu hạn", () => {
    expect(bodyWeightOnDay([...weights, { date: "2026-12-06", kg: Number.NaN }], dayNumber("2026-12-07"))).toBe(68.4);
    expect(bodyWeightOnDay([], dayNumber("2026-12-07"))).toBeNull();
  });
});
