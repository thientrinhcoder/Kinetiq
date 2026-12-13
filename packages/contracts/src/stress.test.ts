import { describe, expect, it } from "vitest";
import { kinetiqStressFromRow, StoredStressComponentsSchema, stressBandOf, STRESS_BAND_MAX } from "./stress.js";

const components = {
  max: 70,
  sleepAvg: 8.5,
  durationSec: { rest: 100, low: 200, medium: 300, high: 400, activity: 500, uncategorized: 600 },
  coverage: 0.9,
  scoredSamples: 50,
  hrRestBpm: 52,
  hrMaxBpm: 188,
  series: [{ ts: "2026-12-05T01:10:00.000Z", value: 31.5, state: "scored" }],
  flags: ["provisional"],
};

describe("stressBandOf", () => {
  it("xếp dải theo số đã làm tròn, cận trên gồm cả cận", () => {
    expect(STRESS_BAND_MAX).toEqual({ rest: 25, low: 50, medium: 75 });
    expect(stressBandOf(25.49)).toBe("rest");
    expect(stressBandOf(25.5)).toBe("low");
    expect(stressBandOf(50)).toBe("low");
    expect(stressBandOf(75.49)).toBe("medium");
    expect(stressBandOf(75.5)).toBe("high");
    expect(stressBandOf(0)).toBe("rest");
    expect(stressBandOf(100)).toBe("high");
  });
});

describe("kinetiqStressFromRow", () => {
  it("ghép cột value và confidence với components đã kiểm", () => {
    const k = kinetiqStressFromRow({ value: 40.2, confidence: "provisional", components });
    expect(k).toMatchObject({ value: 40.2, band: "low", confidence: "provisional", max: 70, sleepAvg: 8.5, flags: ["provisional"] });
  });

  it("value null: band null, vẫn trả thời gian theo dải", () => {
    const k = kinetiqStressFromRow({ value: null, confidence: null, components });
    expect(k.band).toBeNull();
    expect(k.durationSec.activity).toBe(500);
  });

  it("components thiếu khoá, cờ lạ hoặc confidence lạ thì ném lỗi", () => {
    expect(() => kinetiqStressFromRow({ value: 40, confidence: "full", components: { max: 1 } })).toThrow();
    expect(() => kinetiqStressFromRow({ value: 40, confidence: "full", components: { ...components, flags: ["lạ"] } })).toThrow();
    expect(() => kinetiqStressFromRow({ value: 40, confidence: "high", components })).toThrow();
  });

  it("schema components không nhận khoá thừa khi dùng strict", () => {
    expect(() => StoredStressComponentsSchema.strict().parse({ ...components, extra: 1 })).toThrow();
  });
});
