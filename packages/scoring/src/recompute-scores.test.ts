import { describe, expect, it } from "vitest";
import { ALGO_VERSION } from "./params/v1.js";
import {
  recomputeScores,
  type RecomputeScoresDeps,
  type RecomputeScoresLogEntry,
  type SaveScoresScope,
  type ScoreRow,
} from "./recompute-scores.js";
import type { ScoreDataset, ScoreDayHrRow, ScoreDayMetricsRow, ScoreDaySleepRow } from "./score-day.js";

const DAY_MS = 86_400_000;
const shift = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`);

/** 40 ngày tới 2026-12-11: ngủ 23:00–06:30, HRV và nhịp nghỉ dao động nhẹ, mỗi ngày chạy 30 phút. */
function dataset(): ScoreDataset {
  const sleeps: ScoreDaySleepRow[] = [];
  const metrics: ScoreDayMetricsRow[] = [];
  const hrDays: ScoreDayHrRow[] = [];
  for (let k = -39; k <= 0; k += 1) {
    const date = shift("2026-12-11", k);
    sleeps.push({
      date,
      sleepStart: at(shift(date, -1), "23:00"),
      sleepEnd: at(date, "06:30"),
      asleepMin: 400 + (k % 5) * 12,
      stageMin: { deep: 80, light: 220, rem: 95, awake: 25 },
      awakeCount: 3,
      respirationBrpm: 14.2 + (k % 3) * 0.3,
      spo2SleepAvgPct: 95,
      vendorSleepScore: 78,
      napMin: k % 4 === 0 ? 25 : null,
    });
    metrics.push({ date, hrvNightMs: 52 + (k % 7) * 2.5, restingHrBpm: 55 + (k % 4), napMin: null });
    const start = at(date, "06:30");
    const samples = Array.from({ length: 480 }, (_, i) => ({
      ts: new Date(start.getTime() + i * 2 * 60_000),
      bpm: i >= 30 && i < 45 ? 148 + (k % 3) * 4 : 64,
    }));
    hrDays.push({
      date,
      window: { start, end: at(date, "22:30") },
      samples,
      activities: [
        {
          id: `run-${date}`,
          type: "running",
          name: "Chạy quanh hồ Tây",
          start: new Date(start.getTime() + 60 * 60_000),
          durationSec: 1800,
          avgHrBpm: 150,
          hrZoneSec: null,
          strengthSets: [],
        },
      ],
    });
  }
  return {
    profile: { birthYear: 1990, sex: "female", sleepNeedBaseMin: null, hrMaxBpm: 188, hrZoneFloorsBpm: null },
    bodyWeightKg: null,
    sleeps,
    metrics,
    hrDays,
    dailyMaxHr: [],
  };
}

/** JSON có khoá sắp xếp, để so hai lần ghi không phụ thuộc thứ tự khoá. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

function memoryDeps(extra: Partial<ScoreDataset> = {}) {
  const saves: { rows: readonly ScoreRow[]; scope: SaveScoresScope }[] = [];
  const logs: RecomputeScoresLogEntry[] = [];
  const loads: { userId: string; dates: readonly string[]; algoVersion: string }[] = [];
  const deps: RecomputeScoresDeps = {
    load: async (userId, dates, algoVersion) => {
      loads.push({ userId, dates, algoVersion });
      return { ...dataset(), ...extra };
    },
    save: async (rows, scope) => {
      saves.push({ rows, scope });
    },
    log: (entry) => logs.push(entry),
  };
  return { deps, saves, logs, loads };
}

const DATES = ["2026-12-11", "2026-12-09", "2026-12-10", "2026-12-10"];

describe("recomputeScores", () => {
  it("chạy hai lần cùng đầu vào cho cùng các dòng ghi (so JSON đã sắp khoá)", async () => {
    const first = memoryDeps();
    const second = memoryDeps();
    await recomputeScores({ userId: "u-lan", dates: DATES }, first.deps);
    await recomputeScores({ userId: "u-lan", dates: DATES }, second.deps);
    expect(first.saves).toHaveLength(1);
    expect(first.saves[0]!.rows.length).toBeGreaterThan(0);
    expect(canonical(second.saves)).toBe(canonical(first.saves));
  });

  it("đọc một lần cho mọi ngày, ghi đúng khoá (userId, ngày, kind, ALGO_VERSION), giữ số thực", async () => {
    const { deps, saves, loads } = memoryDeps();
    const result = await recomputeScores({ userId: "u-lan", dates: DATES }, deps);
    expect(loads).toEqual([{ userId: "u-lan", dates: ["2026-12-09", "2026-12-10", "2026-12-11"], algoVersion: ALGO_VERSION }]);
    expect(result).toEqual({ recomputedDays: 3, savedRows: saves[0]!.rows.length });
    const { rows, scope } = saves[0]!;
    expect(scope).toEqual({ userId: "u-lan", dates: ["2026-12-09", "2026-12-10", "2026-12-11"], algoVersion: ALGO_VERSION });
    expect(rows.map((r) => `${r.scoreDate}:${r.kind}`)).toEqual([
      "2026-12-09:recovery",
      "2026-12-09:sleep",
      "2026-12-09:strain",
      "2026-12-09:training_status",
      "2026-12-09:readiness",
      "2026-12-10:recovery",
      "2026-12-10:sleep",
      "2026-12-10:strain",
      "2026-12-10:training_status",
      "2026-12-10:readiness",
      "2026-12-11:recovery",
      "2026-12-11:sleep",
      "2026-12-11:strain",
      "2026-12-11:training_status",
      "2026-12-11:readiness",
    ]);
    for (const r of rows) {
      expect(r).toMatchObject({ userId: "u-lan", algoVersion: ALGO_VERSION, confidence: "full" });
      expect(Number.isInteger(r.value)).toBe(false);
    }
  });

  it("log một dòng event scores.recompute chỉ gồm userId, ngày và số đếm", async () => {
    const { deps, logs } = memoryDeps();
    await recomputeScores({ userId: "u-lan", dates: ["2026-12-11"] }, deps);
    expect(logs).toEqual([
      {
        event: "scores.recompute",
        userId: "u-lan",
        dates: ["2026-12-11"],
        recomputedDays: 1,
        savedRows: 5,
        algoVersion: ALGO_VERSION,
      },
    ]);
  });

  it("đầu vào sai: ném RangeError, không đọc, không ghi", async () => {
    const { deps, saves, loads } = memoryDeps();
    await expect(recomputeScores({ userId: " ", dates: ["2026-12-11"] }, deps)).rejects.toThrow(RangeError);
    await expect(recomputeScores({ userId: "u-lan", dates: [] }, deps)).rejects.toThrow(RangeError);
    await expect(recomputeScores({ userId: "u-lan", dates: ["2026-02-30"] }, deps)).rejects.toThrow(/2026-02-30/);
    expect(loads).toHaveLength(0);
    expect(saves).toHaveLength(0);
  });

  it.todo("ngày đã có điểm nhưng lần tính lại không còn bản ghi kind đó: scope.dates gồm ngày đó để lớp lưu xoá dòng cùng algo_version");
  it.todo("ngày thiếu HRV: save nhận dòng recovery value null, confidence null, components.flags có missing_hrv");
  it.todo("load ném lỗi: không gọi save, lỗi được ném lại cho handler");
  it.todo("save ném lỗi: lỗi được ném lại, không ghi log thành công");
  it.todo("không ghi log giá trị đo sức khoẻ, chỉ userId, ngày và số đếm");
  it.todo("input.algoVersion '1.1.1' gắn nhãn đó cho mọi dòng, scope và log; bỏ trống thì dùng ALGO_VERSION");
  it.todo("lỗi: algoVersion rỗng hoặc toàn khoảng trắng ném RangeError, không gọi load");

  describe("căng thẳng hôm qua của Sẵn sàng tập", () => {
    /** Căng thẳng ngày `date` từ mẫu nhịp tim 64 trong cửa sổ 06:30–22:30 của `dataset()`. */
    const stressRow = (date: string) => {
      const start = at(date, "06:30");
      return {
        date,
        window: { start, end: at(date, "22:30") },
        samples: Array.from({ length: 480 }, (_, i) => ({ ts: new Date(start.getTime() + i * 2 * 60_000), bpm: 64 })),
        sleepWindows: [],
        mainSleep: null,
        activities: [],
      };
    };
    /** Điểm đã lưu của 20 ngày tới 2026-12-08, thiếu 2026-12-09. */
    const stored = Array.from({ length: 20 }, (_, i) => ({ date: shift("2026-12-08", i - 19), avg: 20 + (i % 4), coverage: 1 }));
    const stressPart = (rows: readonly ScoreRow[], date: string) => {
      const row = rows.find((r) => r.scoreDate === date && r.kind === "readiness");
      return (row?.components as { parts: { key: string }[] } | undefined)?.parts.some((p) => p.key === "stress");
    };

    it("dùng điểm căng thẳng vừa tính của ngày trước trong cùng lần chạy khi chưa có bản đã lưu", async () => {
      const both = memoryDeps({ stressHistory: stored, stressDays: [stressRow("2026-12-09"), stressRow("2026-12-10")] });
      await recomputeScores({ userId: "u-lan", dates: ["2026-12-09", "2026-12-10"] }, both.deps);
      expect(stressPart(both.saves[0]!.rows, "2026-12-09")).toBe(true);
      expect(stressPart(both.saves[0]!.rows, "2026-12-10")).toBe(true);

      const alone = memoryDeps({ stressHistory: stored, stressDays: [stressRow("2026-12-10")] });
      await recomputeScores({ userId: "u-lan", dates: ["2026-12-10"] }, alone.deps);
      expect(stressPart(alone.saves[0]!.rows, "2026-12-10")).toBe(false);
    });
  });
});
