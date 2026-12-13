import { StoredTrainingStatusComponentsSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { ewmaSeries } from "./ewma.js";
import { scoreDay, type ScoreDayActivity, type ScoreDayHrRow, type ScoreDayInput, type ScoreDayMetricsRow } from "./score-day.js";
import type { ProfileInput } from "./types.js";

const DAY = 86_400_000;
const shift = (date: string, n: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

const profile: ProfileInput = { birthYear: 1990, sex: "unspecified", sleepNeedBaseMin: null, hrMaxBpm: 188, hrZoneFloorsBpm: null };

interface Plan {
  /** Training Load của buổi trong ngày; `undefined` không có buổi, `null` buổi không có số. */
  load?: number | null;
  /** Có mẫu nhịp tim 150 bpm suốt buổi. */
  samples?: boolean;
  hrvStatus?: string;
  /** Training Load của một buổi phụ chồng giờ trong ngày. */
  other?: number;
}

function hrDay(date: string, plan: Plan): ScoreDayHrRow {
  const start = new Date(`${date}T00:00:00Z`);
  const activities: ScoreDayActivity[] =
    plan.load === undefined
      ? []
      : [
          {
            id: `act-${date}`,
            type: "running",
            name: null,
            start: new Date(start.getTime() + 3 * 3_600_000),
            durationSec: 1800,
            avgHrBpm: 150,
            hrZoneSec: null,
            strengthSets: [],
            trainingLoad: plan.load,
          },
        ];
  const samples = plan.samples
    ? Array.from({ length: 16 }, (_, i) => ({ ts: new Date(start.getTime() + 3 * 3_600_000 + i * 120_000), bpm: 150 }))
    : [];
  const otherActivities: ScoreDayActivity[] =
    plan.other === undefined
      ? []
      : [
          {
            id: `phu-${date}`,
            type: "stop_watch",
            name: null,
            start: new Date(start.getTime() + 3 * 3_600_000 + 600_000),
            durationSec: 3600,
            avgHrBpm: null,
            hrZoneSec: null,
            strengthSets: [],
            trainingLoad: plan.other,
          },
        ];
  return { date, window: { start, end: new Date(start.getTime() + DAY) }, samples, activities, otherActivities };
}

/** `days` ngày liền nhau kết thúc ở `last`; `plan(i)` với i = 0 là ngày cũ nhất. */
function dataset(last: string, days: number, plan: (i: number) => Plan, vo2Max: ScoreDayInput["vo2Max"] = []): ScoreDayInput {
  const dates = Array.from({ length: days }, (_, i) => shift(last, i - days + 1));
  const metrics: ScoreDayMetricsRow[] = dates.map((date, i) => ({
    date,
    hrvNightMs: null,
    restingHrBpm: 55,
    napMin: null,
    hrvStatus: plan(i).hrvStatus ?? "BALANCED",
  }));
  return {
    date: last,
    profile,
    bodyWeightKg: null,
    sleeps: [],
    metrics,
    hrDays: dates.map((date, i) => hrDay(date, plan(i))),
    dailyMaxHr: [],
    vo2Max,
  };
}

const training = (input: ScoreDayInput) => scoreDay(input).records.find((r) => r.kind === "training_status");

describe("scoreDay: Trạng thái tập luyện", () => {
  const D = "2026-12-08";
  /** Cứ hai ngày một buổi 60 (ngày nghỉ vẫn có nhịp tim), ngày cuối có buổi. */
  const steady = (i: number): Plan => (i % 2 === 1 ? { load: 60, samples: true } : { samples: true });

  /** Tải tăng thêm 40 trong 14 ngày cuối: ACWR xa mọi ngưỡng nên nhãn không phụ thuộc phần dư khởi tạo. */
  const rising = (days: number) => (i: number): Plan => {
    const fromEnd = days - 1 - i;
    return { samples: true, ...(fromEnd % 2 === 0 ? { load: fromEnd < 14 ? 100 : 60 } : {}) };
  };

  it("không có ngày nào có dữ liệu thì không có bản ghi", () => {
    expect(training(dataset(D, 40, () => ({})))).toBeUndefined();
  });

  it("ghi bản ghi đúng dạng hợp đồng, value là ACWR, nhãn theo chuỗi tải", () => {
    const record = training(dataset(D, 40, steady))!;
    expect(record.kind).toBe("training_status");
    expect(() => StoredTrainingStatusComponentsSchema.strict().parse(record.components)).not.toThrow();
    if (record.kind !== "training_status") throw new Error("sai loại");
    expect(record.value).toBeCloseTo(record.components.acwr, 12);
    expect(record.confidence).toBe("full");
    expect(record.components).toMatchObject({ label: "productive", rule: 7, chainDays: 40, hrvStatus: "BALANCED" });
  });

  it("chuỗi tải bắt đầu ở ngày có dữ liệu đầu tiên, dưới 28 ngày là Chưa đủ dữ liệu nhưng vẫn có ACWR", () => {
    const record = training(dataset(D, 20, steady))!;
    if (record.kind !== "training_status") throw new Error("sai loại");
    expect(record.components).toMatchObject({ label: "insufficient_data", rule: 1, chainDays: 20 });
    expect(record.confidence).toBe("full");
    expect(record.value).toBeGreaterThan(0);
  });

  it("ACWR là EWMA trên cả chuỗi tải, không bị cắt ở 32 ngày như Strain", () => {
    const loads = Array.from({ length: 80 }, (_, i) => (steady(i).load ?? 0) + (i === 40 ? 120 : 0));
    const input = dataset(D, 80, (i) => ({ samples: true, ...(loads[i] === 0 ? {} : { load: loads[i] }) }));
    const record = training(input)!;
    if (record.kind !== "training_status") throw new Error("sai loại");
    const acute = ewmaSeries(loads, 7).at(-1)!;
    const chronic = ewmaSeries(loads, 28).at(-1)!;
    expect(record.components.acuteLoad).toBeCloseTo(acute, 10);
    expect(record.components.chronicLoad).toBeCloseTo(chronic, 10);
    expect(record.components.chainDays).toBe(80);
  });

  it("dữ liệu cũ hơn 112 ngày không đổi nhãn, ACWR lệch dưới 0,01", () => {
    const long = training(dataset(D, 220, rising(220)))!;
    const cut = training(dataset(D, 113, rising(113)))!;
    if (long.kind !== "training_status" || cut.kind !== "training_status") throw new Error("sai loại");
    expect(long.components.label).toBe(cut.components.label);
    expect(long.components.chainDays).toBe(113);
    expect(Math.abs(long.components.acwr - cut.components.acwr)).toBeLessThan(0.01);
  });

  it("tính một ngày cho cùng kết quả khi dữ liệu đọc rộng hơn hay hẹp hơn mức cần", () => {
    const wide = training(dataset(D, 300, rising(300)));
    const exact = training(dataset(D, 113, rising(113)));
    if (wide?.kind !== "training_status" || exact?.kind !== "training_status") throw new Error("sai loại");
    expect(wide.components.label).toBe(exact.components.label);
    expect(wide.components.sessions).toEqual(exact.components.sessions);
    expect(wide.components.validSessions14d).toBe(exact.components.validSessions14d);
  });

  it("buổi phụ chồng giờ vẫn được cộng vào tải ngày (Garmin tính Training Load riêng từng buổi)", () => {
    const withOther = training(dataset(D, 40, (i) => (i === 39 ? { load: 60, samples: true, other: 87 } : steady(i))))!;
    const without = training(dataset(D, 40, steady))!;
    if (withOther.kind !== "training_status" || without.kind !== "training_status") throw new Error("sai loại");
    expect(withOther.components.sessions.slice(0, 2).map((s) => [s.type, s.load])).toEqual([["stop_watch", 87], ["running", 60]]);
    expect(withOther.components.acuteLoad).toBeGreaterThan(without.components.acuteLoad);
    expect(withOther.components.validSessions14d).toBe(without.components.validSessions14d + 1);
  });

  it("buổi thiếu Training Load dùng TRIMP buổi từ nhịp tim và nền nhịp nghỉ, gắn cờ", () => {
    const record = training(dataset(D, 40, (i) => (i === 39 ? { load: null, samples: true } : steady(i))))!;
    if (record.kind !== "training_status") throw new Error("sai loại");
    const last = record.components.sessions[0]!;
    expect(last).toMatchObject({ id: `act-${D}`, source: "trimp" });
    expect(last.load).toBeGreaterThan(10);
    expect(record.components.flags).toContain("trimp_fallback_used");
  });

  it("buổi không có Training Load và không có nhịp tim bị bỏ khỏi tải, gắn cờ", () => {
    const input = dataset(D, 40, (i) => (i === 39 ? { load: null } : steady(i)));
    const record = training({ ...input, metrics: input.metrics.map((m) => ({ ...m, restingHrBpm: null })) })!;
    if (record.kind !== "training_status") throw new Error("sai loại");
    expect(record.components.sessions[0]).toMatchObject({ source: "missing", load: null });
    expect(record.components.flags).toContain("session_load_missing");
  });

  it("HRV Status LOW cùng ACWR cao hoặc tải đều cho Không hiệu quả; VO2 max đi vào xu hướng", () => {
    const vo2Max = [
      { date: shift(D, -20), value: 52 },
      { date: shift(D, -2), value: 51 },
    ];
    const record = training(dataset(D, 40, (i) => ({ ...steady(i), hrvStatus: i === 39 ? "LOW" : "BALANCED" }), vo2Max))!;
    if (record.kind !== "training_status") throw new Error("sai loại");
    expect(record.components).toMatchObject({ hrvStatus: "LOW", hrvBad: true, rawLabel: "unproductive", rule: 3 });
    expect(record.components.vo2.trend).toBe("down");
    expect(record.components.vo2.delta).toBe(-1);
  });
});
