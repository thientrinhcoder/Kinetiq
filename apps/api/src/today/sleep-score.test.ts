import { GarminSleepScoreSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { buildSleepScore } from "./sleep-score.js";

describe("buildSleepScore", () => {
  it.each([
    [0, "poor"],
    [59, "poor"],
    [60, "fair"],
    [79, "fair"],
    [80, "good"],
    [89, "good"],
    [90, "excellent"],
    [100, "excellent"],
  ] as const)("điểm %i thuộc dải %s", (vendorScore, band) => {
    const result = buildSleepScore(vendorScore);
    expect(result).toEqual({ value: vendorScore, band, source: "garmin" });
    expect(GarminSleepScoreSchema.safeParse(result).success).toBe(true);
  });

  it.each([[null], [undefined], [Number.NaN], [-1], [101]])("%s thì chưa có điểm", (vendorScore) => {
    expect(buildSleepScore(vendorScore)).toEqual({ value: null, band: null, source: "garmin" });
  });

  it("làm tròn rồi mới xếp dải", () => {
    expect(buildSleepScore(79.6)).toEqual({ value: 80, band: "good", source: "garmin" });
  });
});
