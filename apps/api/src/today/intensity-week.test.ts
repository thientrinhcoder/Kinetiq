import { describe, expect, it } from "vitest";
import { buildIntensityWeek, mondayOf } from "./intensity-week.js";
import type { DailyMetricRow } from "./metric-tiles.js";

function row(date: string, moderate: number | null, vigorous: number | null, goal: number | null = 300): DailyMetricRow {
  return {
    date,
    hrvNightMs: null,
    restingHrBpm: null,
    steps: null,
    stressAvg: null,
    stressQualifier: null,
    caloriesTotal: null,
    caloriesActive: null,
    minHrBpm: null,
    maxHrBpm: null,
    intensityMinutesModerate: moderate,
    intensityMinutesVigorous: vigorous,
    intensityMinutesGoal: goal,
  };
}

// Số thật của tuần 07–13/12/2026 trong kinetiq_e3_real: 07/12 vừa 30, mạnh 43; 08/12 vừa 10, mạnh 9; còn lại 0.
const WEEK = [
  row("2026-12-07", 30, 43),
  row("2026-12-08", 10, 9),
  row("2026-12-09", 0, 0),
  row("2026-12-10", 0, 0),
  row("2026-12-11", 0, 0),
];

describe("mondayOf", () => {
  it("thứ Hai là chính nó, các ngày trong tuần lùi về thứ Hai, Chủ nhật thuộc tuần trước", () => {
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-11")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
  });

  it("qua ranh giới tháng và năm", () => {
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });
});

describe("buildIntensityWeek", () => {
  it("cộng phút vừa và hai lần phút mạnh từ thứ Hai tới ngày xem: 116 + 28 = 144", () => {
    expect(buildIntensityWeek("2026-12-11", WEEK)).toEqual({ weekStart: "2026-12-07", goalMin: 300, doneMin: 144 });
  });

  it("chỉ tính tới ngày xem, không cộng ngày sau đó", () => {
    expect(buildIntensityWeek("2026-12-07", WEEK)).toEqual({ weekStart: "2026-12-07", goalMin: 300, doneMin: 116 });
    expect(buildIntensityWeek("2026-12-08", WEEK)).toEqual({ weekStart: "2026-12-07", goalMin: 300, doneMin: 144 });
  });

  it("tuần mới bắt đầu thứ Hai: không cộng phút của tuần trước", () => {
    const rows = [row("2026-12-13", 90, 90), row("2026-12-14", 20, 5)];
    expect(buildIntensityWeek("2026-12-14", rows)).toEqual({ weekStart: "2026-12-14", goalMin: 300, doneMin: 30 });
  });

  it("ngày xem chưa có mục tiêu hoặc mục tiêu 0: null", () => {
    expect(buildIntensityWeek("2026-12-11", [...WEEK.slice(0, 4), row("2026-12-11", 0, 0, null)])).toBeNull();
    expect(buildIntensityWeek("2026-12-11", [...WEEK.slice(0, 4), row("2026-12-11", 0, 0, 0)])).toBeNull();
  });

  it("thiếu dòng hoặc thiếu số phút của một ngày trong tuần: null, không coi là 0", () => {
    expect(buildIntensityWeek("2026-12-11", WEEK.filter((r) => r.date !== "2026-12-09"))).toBeNull();
    expect(buildIntensityWeek("2026-12-11", WEEK.map((r) => (r.date === "2026-12-08" ? row(r.date, null, 9) : r)))).toBeNull();
    expect(buildIntensityWeek("2026-12-11", WEEK.map((r) => (r.date === "2026-12-10" ? row(r.date, 0, null) : r)))).toBeNull();
  });

  it("ngày xem không có dòng nào: null", () => {
    expect(buildIntensityWeek("2026-12-12", WEEK)).toBeNull();
  });
});
