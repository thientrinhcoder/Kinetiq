import { StressDaySchema } from "@kinetiq/contracts";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import { scoreDayFromStoredRows } from "../scores/score-day.js";
import { buildStressDay, garminStressOf, type StressScoreRow } from "./stress-day.js";

const components = {
  max: 71.4,
  sleepAvg: 9.8,
  durationSec: { rest: 21_600, low: 14_400, medium: 3_600, high: 1_200, activity: 2_400, uncategorized: 15_000 },
  coverage: 0.93,
  scoredSamples: 2_400,
  hrRestBpm: 52,
  hrMaxBpm: 188,
  series: [
    { ts: "2026-12-05T01:10:00.000Z", value: 31.5, state: "scored" },
    { ts: "2026-12-05T01:20:00.000Z", value: null, state: "motion" },
  ],
  flags: ["low_wear_coverage"],
};

const row = (algoVersion: string, value: number | null = 36.2, over: Partial<StressScoreRow> = {}): StressScoreRow => ({
  value,
  confidence: value === null ? null : "full",
  algoVersion,
  components,
  ...over,
});

const garminRow = {
  stressAvg: 33,
  stressMaxLevel: 92,
  stressQualifier: "balanced",
  stressRestSeconds: 20_460,
  stressLowSeconds: 15_000,
  stressMediumSeconds: 4_200,
  stressHighSeconds: 600,
  stressActivitySeconds: 3_000,
  stressUncategorizedSeconds: 800,
};

describe("buildStressDay", () => {
  it("ghép dòng stress đã lưu và số Garmin; dải theo điểm đã làm tròn; khớp StressDaySchema", () => {
    const day = buildStressDay("2026-12-05", [row(ALGO_VERSION)], garminRow);
    expect(() => StressDaySchema.parse(day)).not.toThrow();
    expect(day).toMatchObject({
      date: "2026-12-05",
      algoVersion: ALGO_VERSION,
      kinetiq: { value: 36.2, band: "low", confidence: "full", max: 71.4, sleepAvg: 9.8, hrRestBpm: 52, hrMaxBpm: 188 },
      garmin: { avg: 33, maxLevel: 92, qualifier: "balanced", durationSec: { rest: 20_460, high: 600, uncategorized: 800 } },
    });
    expect(day.kinetiq!.series).toHaveLength(2);
  });

  it("biên dải: 25,4 làm tròn 25 là Nghỉ; 25,5 làm tròn 26 là Thấp; 75,6 là Cao", () => {
    const bandOf = (value: number) => buildStressDay("2026-12-05", [row(ALGO_VERSION, value)], undefined).kinetiq!.band;
    expect(bandOf(25.4)).toBe("rest");
    expect(bandOf(25.5)).toBe("low");
    expect(bandOf(75.4)).toBe("medium");
    expect(bandOf(75.6)).toBe("high");
  });

  it("đọc phiên bản hiện hành nếu có, không thì phiên bản mới nhất, không trộn", () => {
    const both = buildStressDay("2026-12-05", [row("1.2.0", 80), row(ALGO_VERSION, 40)], undefined);
    expect(both.kinetiq!.value).toBe(40);
    const older = buildStressDay("2026-12-05", [row("1.2.0", 80), row("1.2.1", 60)], undefined);
    expect(older.algoVersion).toBe("1.2.1");
    expect(older.kinetiq!.value).toBe(60);
  });

  it("ngày không có dòng điểm: kinetiq null, algoVersion hiện hành; Garmin chưa trả thì mọi trường null", () => {
    const day = buildStressDay("2026-12-05", [], undefined);
    expect(day.kinetiq).toBeNull();
    expect(day.algoVersion).toBe(ALGO_VERSION);
    expect(day.garmin).toEqual(garminStressOf(undefined));
    expect(day.garmin.avg).toBeNull();
    expect(Object.values(day.garmin.durationSec).every((v) => v === null)).toBe(true);
    expect(() => StressDaySchema.parse(day)).not.toThrow();
  });

  it("dòng có value null (không mẫu nào được tính): band và confidence null, vẫn trả thời gian theo dải", () => {
    const day = buildStressDay("2026-12-05", [row(ALGO_VERSION, null)], garminRow);
    expect(day.kinetiq).toMatchObject({ value: null, band: null, confidence: null });
    expect(day.kinetiq!.durationSec.activity).toBe(2_400);
  });

  it("components sai dạng thì ném lỗi, không trả điểm sai", () => {
    expect(() => buildStressDay("2026-12-05", [row(ALGO_VERSION, 40, { components: { max: 40 } })], undefined)).toThrow();
  });
});

describe("scoreDayFromStoredRows với dòng stress", () => {
  it("bỏ dòng stress: ba điểm của ScoreDay không đổi và không ném lỗi kind lạ", () => {
    const day = scoreDayFromStoredRows(
      "2026-12-05",
      [{ kind: "stress", value: 36.2, confidence: "full", algoVersion: ALGO_VERSION, components }],
      10,
    );
    expect(day.algoVersion).toBe(ALGO_VERSION);
    expect(day.recovery.value).toBeNull();
    expect(day.strain.value).toBeNull();
  });
});
