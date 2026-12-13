import { StoredReadinessComponentsSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { dayNumber } from "./day-index.js";
import { ewmaSeries } from "./ewma.js";
import { scoreReadinessDay, stressZYesterday, wakeTime, type ReadinessScoreContext, type ScoreDayStressAvg } from "./readiness-day.js";
import type { ScoreDayActivity, ScoreDayHrRow, ScoreDayInput } from "./score-day.js";
import { trainingAcwr } from "./training-status.js";
import type { ProfileInput } from "./types.js";

const DAY = 86_400_000;
const shift = (date: string, n: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const profile: ProfileInput = { birthYear: 1990, sex: "unspecified", sleepNeedBaseMin: null, hrMaxBpm: 188, hrZoneFloorsBpm: null };

const D = "2026-12-08";

/** Ngày có buổi chạy lúc 03:00Z (10:00 giờ Việt Nam) dài 30 phút, Training Load `load`. */
function hrDay(date: string, load: number | undefined): ScoreDayHrRow {
  const start = new Date(`${date}T00:00:00Z`);
  const activities: ScoreDayActivity[] =
    load === undefined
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
            trainingLoad: load,
          },
        ];
  const samples = Array.from({ length: 16 }, (_, i) => ({ ts: new Date(start.getTime() + 3 * 3_600_000 + i * 120_000), bpm: 150 }));
  return { date, window: { start, end: new Date(start.getTime() + DAY) }, samples, activities, otherActivities: [] };
}

function dataset(days: number, load: (i: number) => number | undefined, stressHistory?: ScoreDayStressAvg[]): ScoreDayInput {
  const dates = Array.from({ length: days }, (_, i) => shift(D, i - days + 1));
  return {
    date: D,
    profile,
    bodyWeightKg: null,
    sleeps: [],
    metrics: [],
    hrDays: dates.map((date, i) => hrDay(date, load(i))),
    dailyMaxHr: [],
    ...(stressHistory ? { stressHistory } : {}),
  };
}

const ctx = (over: Partial<ReadinessScoreContext> = {}): ReadinessScoreContext => ({
  recovery: 70,
  recoveryProvisional: false,
  vendorSleepScore: 80,
  sleepDebtMin: 10,
  wakeAt: null,
  ...over,
});

/** Cứ hai ngày một buổi tải 60; ngày cuối (D) không có buổi, ngày D − 1 có. */
const everyOther = (days: number) => (i: number) => ((days - 1 - i) % 2 === 1 ? 60 : undefined);

describe("giờ thức dậy mặc định", () => {
  it("không có giấc ngủ: 04:00 giờ Việt Nam của ngày D", () => {
    expect(wakeTime(D, null).toISOString()).toBe("2026-12-07T21:00:00.000Z");
  });
  it("có giấc ngủ: giờ dậy của giấc ngủ", () => {
    const end = new Date("2026-12-07T23:10:00Z");
    expect(wakeTime(D, end)).toBe(end);
  });
});

describe("scoreReadinessDay", () => {
  const today = dayNumber(D);

  it("không có Hồi phục: không có bản ghi", () => {
    expect(scoreReadinessDay(dataset(40, everyOther(40)), today, ctx({ recovery: null }))).toBeNull();
  });

  it("ACWR là kết quả cuối ngày D − 1: buổi lớn ngày D không đổi điểm", () => {
    const base = scoreReadinessDay(dataset(40, everyOther(40)), today, ctx())!;
    const withBigSessionToday = scoreReadinessDay(dataset(40, (i) => (i === 39 ? 300 : everyOther(40)(i))), today, ctx())!;
    expect(withBigSessionToday.value).toBe(base.value);
    const load = base.components.parts.find((p) => p.key === "load")!;
    const loads = Array.from({ length: 39 }, (_, i) => everyOther(40)(i) ?? 0);
    const expected = trainingAcwr(ewmaSeries(loads, 7).at(-1)!, ewmaSeries(loads, 28).at(-1)!);
    expect(load.value).toBeCloseTo(expected, 12);
  });

  it("chuỗi tải trước ngày D chưa đủ 28 ngày: bỏ thành phần tải, ghi ở missing", () => {
    const short = scoreReadinessDay(dataset(28, everyOther(28)), today, ctx())!;
    expect(short.components.missing).toContain("load");
    const enough = scoreReadinessDay(dataset(29, everyOther(29)), today, ctx())!;
    expect(enough.components.missing).not.toContain("load");
  });

  it("thời gian hồi phục: buổi tải 60 kết thúc 17,5 giờ trước lúc dậy 04:00 còn 6,5 giờ", () => {
    const record = scoreReadinessDay(dataset(40, everyOther(40)), today, ctx())!;
    expect(record.components.recoveryHours).toBeCloseTo(6.5, 9);
    expect(record.components.recoverySessions).toHaveLength(1);
    expect(record.components.recoverySessions[0]).toMatchObject({ id: `act-${shift(D, -1)}`, load: 60, source: "garmin", needHours: 24 });
    expect(record.components.wakeAt).toBe("2026-12-07T21:00:00.000Z");
  });

  it("dùng giờ dậy của giấc ngủ chính khi có", () => {
    const wakeAt = new Date("2026-12-07T23:00:00Z");
    const record = scoreReadinessDay(dataset(40, everyOther(40)), today, ctx({ wakeAt }))!;
    expect(record.components.recoveryHours).toBeCloseTo(4.5, 9);
  });

  it("buổi của ngày D (sau lúc dậy) không tính vào giờ hồi phục", () => {
    const record = scoreReadinessDay(dataset(40, () => 100), today, ctx())!;
    const ids = record.components.recoverySessions.map((s) => s.id);
    expect(ids).not.toContain(`act-${D}`);
  });

  it("không có buổi nào trong 5 ngày: 0 giờ, không liệt kê buổi", () => {
    const record = scoreReadinessDay(dataset(40, (i) => (i < 20 ? 60 : undefined)), today, ctx())!;
    expect(record.components.recoveryHours).toBe(0);
    expect(record.components.recoverySessions).toEqual([]);
  });

  it("bản ghi đúng dạng hợp đồng, value là điểm, nhãn Tạm tính vì chưa có cảm nhận năng lượng", () => {
    const record = scoreReadinessDay(dataset(40, everyOther(40)), today, ctx())!;
    expect(() => StoredReadinessComponentsSchema.strict().parse(record.components)).not.toThrow();
    expect(record.confidence).toBe("full");
    expect(record.components.flags).toContain("readiness_uncalibrated");
    expect(record.components.band).toBe(record.value >= 80 ? "very_ready" : record.value >= 60 ? "ready" : record.value >= 40 ? "moderate" : "low");
  });

  it("Hồi phục nền 7–13 ngày thì confidence provisional", () => {
    expect(scoreReadinessDay(dataset(40, everyOther(40)), today, ctx({ recoveryProvisional: true }))!.confidence).toBe("provisional");
  });

  it("buổi thiếu tải trong 5 ngày gần nhất gắn cờ và không vào giờ hồi phục", () => {
    const input = dataset(40, everyOther(40));
    const hrDays = input.hrDays.map((d) =>
      d.date === shift(D, -2) ? { ...d, activities: [{ ...hrDay(d.date, 0).activities[0]!, trainingLoad: null }] } : d,
    );
    const record = scoreReadinessDay({ ...input, hrDays }, today, ctx())!;
    expect(record.components.flags).toContain("session_load_missing");
  });

  it("dưới 4 thành phần: không có bản ghi", () => {
    const record = scoreReadinessDay(dataset(10, () => undefined), today, ctx({ vendorSleepScore: null, sleepDebtMin: null }));
    expect(record).toBeNull();
  });

  it("căng thẳng hôm qua lấy từ điểm đã lưu: z so với nền 28 ngày trước đó", () => {
    const history: ScoreDayStressAvg[] = Array.from({ length: 15 }, (_, i) => ({
      date: shift(D, i - 15),
      avg: i === 14 ? 20 : 40 + (i % 3),
      coverage: 0.9,
    }));
    const record = scoreReadinessDay(dataset(40, everyOther(40), history), today, ctx())!;
    const part = record.components.parts.find((p) => p.key === "stress")!;
    expect(part.value).toBeLessThan(-1);
    expect(part.score).toBeGreaterThan(80);
    expect(record.components.missing).not.toContain("stress");
  });
});

describe("stressZYesterday", () => {
  const yesterday = shift(D, -1);
  const rows = (n: number, avg: (i: number) => number, coverage = 0.9): ScoreDayStressAvg[] =>
    Array.from({ length: n }, (_, i) => ({ date: shift(yesterday, i - n + 1), avg: avg(i), coverage }));

  it("nền dưới 7 ngày: không có z", () => {
    expect(stressZYesterday(rows(7, () => 40), yesterday)).toBeNull();
    expect(stressZYesterday(rows(8, () => 40), yesterday)).not.toBeNull();
  });

  it("hôm qua thiếu hoặc độ phủ dưới 60%: không có z", () => {
    expect(stressZYesterday(rows(20, () => 40).slice(0, -1), yesterday)).toBeNull();
    const low = rows(20, () => 40).map((r) => (r.date === yesterday ? { ...r, coverage: 0.59 } : r));
    expect(stressZYesterday(low, yesterday)).toBeNull();
    const nullAvg = rows(20, () => 40).map((r) => (r.date === yesterday ? { ...r, avg: null } : r));
    expect(stressZYesterday(nullAvg, yesterday)).toBeNull();
  });

  it("ngày độ phủ thấp không vào nền", () => {
    const history = rows(20, (i) => (i === 3 ? 95 : 40)).map((r, i) => (i === 3 ? { ...r, coverage: 0.2 } : r));
    expect(stressZYesterday(history, yesterday)).toBe(0);
  });

  it("σ có sàn 3 điểm: hôm qua cao hơn nền 6 điểm cho z = 2", () => {
    const history = rows(20, (i) => (i === 19 ? 46 : 40));
    expect(stressZYesterday(history, yesterday)).toBeCloseTo(2, 9);
  });

  it("chỉ dùng 28 ngày trước hôm qua, không dùng ngày sau", () => {
    const history = [...rows(20, () => 40), { date: D, avg: 99, coverage: 1 }];
    expect(stressZYesterday(history, yesterday)).toBe(0);
  });
});
