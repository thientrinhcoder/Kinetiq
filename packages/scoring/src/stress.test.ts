import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STRAIN, STRESS } from "./params/v1.js";
import { computeDayStress, type StressInput } from "./stress.js";
import { stressRealCases } from "./stress-real-cases.fixtures.js";
import { trimpPerMinute } from "./strain.js";
import type { HrSample } from "./types.js";

const MIN = 60_000;
const STEP = 2 * MIN;
/** Người dùng mẫu Spec §13/§17.3: HRmax 184, nền nhịp nghỉ 54, dự trữ 130. */
const REST = 54;
const MAX = 184;
const T0 = new Date("2026-12-13T01:00:00Z");

const at = (minutes: number) => new Date(T0.getTime() + minutes * MIN);

/** `count` mẫu 2 phút liên tiếp từ phút `fromMin`, cùng nhịp `bpm`. */
function flat(fromMin: number, count: number, bpm: number): HrSample[] {
  return Array.from({ length: count }, (_, i) => ({ ts: new Date(at(fromMin).getTime() + i * STEP), bpm }));
}

/** Cửa sổ 60 phút `[0, 60)`, nền 54, HRmax 184, không giấc ngủ, không hoạt động. */
function input(over: Partial<StressInput> & Pick<StressInput, "samples">): StressInput {
  return {
    hrRestBpm: REST,
    hrMaxBpm: MAX,
    window: { start: at(0), end: at(60) },
    sleepWindows: [],
    activities: [],
    ...over,
  };
}

describe("computeDayStress: đối chiếu stress-backtest.py (phương án A0) trên dữ liệu thật", () => {
  for (const c of stressRealCases) {
    it(`cửa sổ "${c.name}" khớp avg, thời gian dải, độ phủ, max và chuỗi 10 phút`, () => {
      const r = computeDayStress({
        samples: c.samples.map(([s, bpm]) => ({ ts: new Date(s * 1000), bpm })),
        hrRestBpm: c.hrRestBpm,
        hrMaxBpm: c.hrMaxBpm,
        window: { start: new Date(c.windowSec[0] * 1000), end: new Date(c.windowSec[1] * 1000) },
        sleepWindows: c.sleeps.map(([a, b]) => ({ start: new Date(a * 1000), end: new Date(b * 1000) })),
        activities: c.activities.map(([a, b]) => ({ start: new Date(a * 1000), end: new Date(b * 1000) })),
      });
      const e = c.expected;
      expect(r.avg).toBeCloseTo(e.avg, 9);
      expect(r.max).toBeCloseTo(e.max, 9);
      expect(r.scoredSamples).toBe(e.scoredSamples);
      expect(r.coverage).toBeCloseTo(e.coverage, 9);
      for (const band of ["rest", "low", "medium", "high", "activity"] as const) {
        expect(r.durationSec[band]).toBe(e.samplesByBand[band] * 120);
      }
      const windowSec = c.windowSec[1] - c.windowSec[0];
      const classified = Object.values(e.samplesByBand).reduce((a, b) => a + b, 0) * 120;
      expect(r.durationSec.uncategorized).toBe(Math.max(0, windowSec - classified));
      expect(r.series).toHaveLength(e.series.length);
      r.series.forEach((p, i) => {
        const [ts, value] = e.series[i]!;
        expect(Date.parse(p.ts) / 1000).toBe(ts);
        if (value === null) expect(p.value).toBeNull();
        else expect(p.value).toBeCloseTo(value, 9);
      });
    });
  }

  it("ba cửa sổ phủ ba tình huống: buổi tập, giấc ngủ cắt đầu cửa sổ, và nhịp cao tới mức vận động", () => {
    const byName = Object.fromEntries(stressRealCases.map((c) => [c.name, c]));
    expect(byName.activity!.expected.samplesByBand.activity).toBeGreaterThan(0);
    expect(byName.sleepEnd!.sleeps.length).toBeGreaterThan(0);
    expect(byName.sleepEnd!.expected.samplesInWindow).toBeGreaterThan(byName.sleepEnd!.expected.scoredSamples);
    expect(byName.plain!.expected.samplesByBand.high).toBeGreaterThan(0);
  });
});

describe("computeDayStress: test vector Spec §17.3 (HRmax 184, nền 54)", () => {
  it("hr 62 bpm: x = 0,0615, S = 9,8, dải Nghỉ", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 62) }));
    expect(r.avg).toBeCloseTo(9.79, 2);
    expect(r.durationSec.rest).toBe(30 * 120);
  });

  it("hr 78 bpm: x = 0,1846, S = 65,7, dải Vừa", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 78) }));
    expect(r.avg).toBeCloseTo(65.73, 2);
    expect(r.durationSec.medium).toBe(30 * 120);
  });

  it("hr 95 bpm: x = 0,3154 ≥ 0,30, xếp vận động, không tính stress", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 95) }));
    expect(r.avg).toBeNull();
    expect(r.max).toBeNull();
    expect(r.scoredSamples).toBe(0);
    expect(r.durationSec.activity).toBe(30 * 120);
    expect(r.series.every((p) => p.state === "motion" && p.value === null)).toBe(true);
  });

  it("làm mượt trung vị 10 phút: một mẫu vọt 130 bpm giữa các mẫu 60 bpm không thành vận động", () => {
    const samples = flat(0, 30, 60);
    samples[15] = { ts: samples[15]!.ts, bpm: 130 };
    const r = computeDayStress(input({ samples }));
    expect(r.durationSec.activity).toBe(0);
    expect(r.scoredSamples).toBe(30);
  });

  it("dải theo S chưa làm tròn, cận trên gồm cả cận: S = 25 vào Nghỉ, S > 25 vào Thấp", () => {
    // S = 25 khi x = 0,04 + 0,25 × 0,22 = 0,095. Dùng nền 50, HRmax 150 (dự trữ 100) để bpm tròn: 50 + 9,5 = 59,5.
    const exact = computeDayStress(input({ samples: flat(0, 30, 59.5), hrRestBpm: 50, hrMaxBpm: 150 }));
    expect(exact.avg).toBeCloseTo(25, 6);
    expect(exact.durationSec.rest).toBe(30 * 120);
    const above = computeDayStress(input({ samples: flat(0, 30, 60), hrRestBpm: 50, hrMaxBpm: 150 }));
    expect(above.durationSec.low).toBe(30 * 120);
  });
});

describe("computeDayStress: ca biên", () => {
  it("không có nhịp nghỉ: không tính, cờ stress_not_computable, cả cửa sổ là không phân loại", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 70), hrRestBpm: null }));
    expect(r.avg).toBeNull();
    expect(r.max).toBeNull();
    expect(r.series).toEqual([]);
    expect(r.flags).toContain("stress_not_computable");
    expect(r.durationSec).toEqual({ rest: 0, low: 0, medium: 0, high: 0, activity: 0, uncategorized: 3600 });
  });

  it("HRmax không lớn hơn nhịp nghỉ: không tính", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 70), hrMaxBpm: REST }));
    expect(r.flags).toContain("stress_not_computable");
    expect(r.avg).toBeNull();
  });

  it("nhịp nghỉ lấy từ hồ sơ: vẫn tính, gắn cờ provisional", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 70), hrRestProvisional: true }));
    expect(r.avg).not.toBeNull();
    expect(r.flags).toContain("provisional");
  });

  it("độ phủ thấp: vẫn tính, gắn cờ low_wear_coverage và độ phủ đúng tỷ lệ", () => {
    const r = computeDayStress(input({ samples: flat(0, 12, 70) }));
    expect(r.coverage).toBeCloseTo((12 * 120) / 3600, 9);
    expect(r.flags).toContain("low_wear_coverage");
    expect(r.avg).not.toBeNull();
    expect(r.durationSec.uncategorized).toBe(3600 - 12 * 120);
  });

  it("đủ độ phủ: không có cờ low_wear_coverage", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 70) }));
    expect(r.coverage).toBe(1);
    expect(r.flags).not.toContain("low_wear_coverage");
  });

  it("cả cửa sổ nằm trong giấc ngủ: không có điểm, không có thời gian dải", () => {
    const r = computeDayStress(input({ samples: flat(0, 30, 52), sleepWindows: [{ start: at(-10), end: at(70) }] }));
    expect(r.avg).toBeNull();
    expect(r.max).toBeNull();
    expect(r.series).toEqual([]);
    expect(r.scoredSamples).toBe(0);
    expect(r.durationSec).toEqual({ rest: 0, low: 0, medium: 0, high: 0, activity: 0, uncategorized: 3600 });
    expect(r.flags).not.toContain("stress_not_computable");
  });

  it("mẫu đúng bằng ngưỡng 0,30 (93 bpm với nền 54, HRmax 184) xếp vận động; thấp hơn một bpm thì tính stress", () => {
    const onThreshold = computeDayStress(input({ samples: flat(0, 30, 93) }));
    expect(onThreshold.durationSec.activity).toBe(30 * 120);
    expect(onThreshold.scoredSamples).toBe(0);
    const below = computeDayStress(input({ samples: flat(0, 30, 92) }));
    expect(below.durationSec.activity).toBe(0);
    expect(below.scoredSamples).toBe(30);
  });

  it("buổi tập: mẫu trong buổi và 30 phút sau xếp vận động, mẫu kế tiếp tính stress", () => {
    const r = computeDayStress(
      input({
        samples: flat(0, 30, 60),
        activities: [{ start: at(10), end: at(20) }],
      }),
    );
    // Vận động từ phút 10 tới phút 50 gồm cả hai đầu, mẫu 2 phút: phút 10, 12, ..., 50 là 21 mẫu.
    expect(r.durationSec.activity).toBe(21 * 120);
    expect(r.scoredSamples).toBe(30 - 21);
  });

  it("mẫu ngoài 30–230 bpm bị bỏ trước khi làm mượt", () => {
    const samples = flat(0, 30, 70);
    samples[10] = { ts: samples[10]!.ts, bpm: 0 };
    const r = computeDayStress(input({ samples }));
    expect(r.scoredSamples).toBe(29);
  });

  it("stress.max là null khi không cửa sổ 30 phút nào đủ mẫu, và bằng trung bình khi đủ", () => {
    const sparse = computeDayStress(input({ samples: flat(0, 7, 78) }));
    expect(sparse.avg).not.toBeNull();
    expect(sparse.max).toBeNull();
    const enough = computeDayStress(input({ samples: flat(0, 8, 78) }));
    expect(enough.max).toBeCloseTo(enough.avg!, 9);
  });

  it("stress.max là trung bình trượt 30 phút lớn nhất, không phải mẫu đơn lẻ cao nhất", () => {
    const samples = [...flat(0, 15, 62), ...flat(30, 15, 78)];
    const r = computeDayStress(input({ samples }));
    expect(r.max).toBeCloseTo(65.73, 2);
    expect(r.avg).toBeCloseTo((9.79 + 65.73) / 2, 2);
  });
});

describe("ngưỡng vận động của Căng thẳng tách khỏi ngưỡng TRIMP của Strain", () => {
  it("hai tham số có giá trị khác nhau và nằm ở hai khối riêng", () => {
    expect(STRESS.motionReserve).toBe(0.3);
    expect(STRAIN.trimpMinReserve).toBe(0.2);
    expect(STRESS.motionReserve).not.toBe(STRAIN.trimpMinReserve);
  });

  it("mẫu x = 0,25 vừa tính TRIMP vừa tính Căng thẳng; đổi ngưỡng Căng thẳng không đổi TRIMP", () => {
    const bpm = REST + 0.25 * (MAX - REST); // 86,5 bpm
    const samples = flat(0, 30, bpm);
    const trimpBefore = trimpPerMinute(0.25, "male");
    expect(trimpBefore).toBeGreaterThan(0);

    const byDefault = computeDayStress(input({ samples }));
    expect(byDefault.scoredSamples).toBe(30);

    const lowered = computeDayStress(input({ samples }), { ...STRESS, motionReserve: 0.2 });
    expect(lowered.scoredSamples).toBe(0);
    expect(lowered.durationSec.activity).toBe(30 * 120);

    expect(trimpPerMinute(0.25, "male")).toBe(trimpBefore);
  });

  it("ngưỡng TRIMP giữ 0,20 dù ngưỡng Căng thẳng đổi: hàm Căng thẳng không đọc STRAIN", () => {
    const raised = computeDayStress(input({ samples: flat(0, 30, 86.5) }), { ...STRESS, motionReserve: 0.5 });
    expect(raised.scoredSamples).toBe(30);
    expect(trimpPerMinute(0.2, "male")).toBeGreaterThan(0);
    expect(trimpPerMinute(0.19, "male")).toBe(0);
  });

  it("mã nguồn stress.ts không import strain.ts và không nhắc tới STRAIN hay trimpMinReserve", () => {
    const source = readFileSync(new URL("./stress.ts", import.meta.url), "utf8");
    const code = source
      .split("\n")
      .filter((line) => !line.trimStart().startsWith("//") && !line.trimStart().startsWith("*"))
      .join("\n");
    expect(code).not.toMatch(/strain\.js|STRAIN|trimpMinReserve/);
  });
});

describe("stress.sleep_avg: căng thẳng khi ngủ báo riêng", () => {
  const sleep = { start: at(-120), end: at(-1) };

  it("trung bình S trên mẫu trong giấc ngủ chính, cùng công thức, không đổi điểm ngày", () => {
    // 60 mẫu × 2 phút phủ 120 phút ngủ; hr 62 → S = 9,79 (Spec §17.3). Cả ngày thức hr 78 → S = 65,73.
    const samples = [...flat(-120, 60, 62), ...flat(0, 30, 78)];
    const withSleep = computeDayStress(input({ samples, mainSleep: sleep }));
    const without = computeDayStress(input({ samples }));
    expect(withSleep.sleepAvg).toBeCloseTo(9.79, 2);
    expect(withSleep.avg).toBeCloseTo(65.73, 2);
    expect(withSleep.avg).toBe(without.avg);
    expect(withSleep.durationSec).toEqual(without.durationSec);
    expect(without.sleepAvg).toBeNull();
  });

  it("không loại mẫu vận động trong lúc ngủ: x ≥ 0,30 vẫn vào sleep_avg, S bị chặn ở 100", () => {
    const r = computeDayStress(input({ samples: [...flat(-120, 60, 100), ...flat(0, 30, 62)], mainSleep: sleep }));
    expect(r.sleepAvg).toBe(100);
    expect(r.durationSec.activity).toBe(0);
  });

  it("giấc ngủ không có mẫu nào hoặc không tính được nền thì sleep_avg là null", () => {
    expect(computeDayStress(input({ samples: flat(0, 30, 62), mainSleep: sleep })).sleepAvg).toBeNull();
    const noRest = computeDayStress(input({ samples: flat(-120, 60, 62), hrRestBpm: null, mainSleep: sleep }));
    expect(noRest.sleepAvg).toBeNull();
    expect(noRest.flags).toContain("stress_not_computable");
  });
});
