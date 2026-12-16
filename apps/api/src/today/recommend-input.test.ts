import { describe, expect, it } from "vitest";
import { scoreDayFromStoredRows } from "../scores/score-day.js";
import type { DailyMetricRow, SleepRow } from "./metric-tiles.js";
import { buildRecommendInput, type RecommendSources } from "./recommend-input.js";
import { lastDays } from "./today-date.js";

describe("buildRecommendInput", () => {
  it.todo("ca thường: Hồi phục 72,4 giữ nguyên số thực, dải green theo số làm tròn 72");
  it.todo("biên: Hồi phục 66,5 làm tròn 67 nên dải green; 66,4 làm tròn 66 nên dải yellow");
  it.todo("Hồi phục null (đang học hoặc thiếu HRV): recovery null, hrvZ null");
  it.todo("hrvZ lấy từ thành phần 'hrv' đã lưu của dòng Hồi phục");
  it.todo("recentReadings đủ 3 ngày, cũ trước; ngày thiếu số đo có giá trị null, không bỏ ngày");
  it.todo("HRV bị loại khi giấc ngủ chính dưới 180 phút (validateDay), nên không vào chuỗi cảnh báo");
  it.todo("nền chỉ dùng 28 ngày trước ngày xem, không gồm ngày xem; dưới 7 ngày là giai đoạn learning");
  it.todo("illnessSigns true khi từ 2 dấu hiệu cùng ngày (HRV thấp và nhịp nghỉ cao), false khi chỉ 1");
  it.todo("strainLast7Days đủ 7 phần tử, ngày không có điểm Strain là null, Strain làm tròn một chữ số");
  it.todo("load và target lấy từ dòng Strain của ngày xem");
  it.todo("ngày chưa có dòng Strain nhưng có Hồi phục: target tính lại bằng targetStrain, load null");
  it.todo("không có dòng Giấc ngủ: nhu cầu, nợ, độ đều, giờ đi ngủ đều null (không phải 0)");
  it.todo("cân nặng null khi hồ sơ chưa có; giờ vận động = tổng phút hoạt động / 60");
  it.todo("cùng dữ liệu hai lần gọi cho cùng đầu vào (xác định)");
  it.todo("stressDays và energyToday được chuyển nguyên cho recommend(), không đổi thứ tự");
  it.todo("không có Căng thẳng và Năng lượng: stressDays rỗng, energyToday null (luật §10.6 bị bỏ kèm lý do)");
});

const DATE = "2026-12-11";

/** 29 ngày (28 ngày trước `DATE` và `DATE`) quanh nền HRV 58 ms, nhịp nghỉ 54, nhịp thở 14,6; `override` ghi đè từng ngày. */
function sources(override: Record<string, Partial<DailyMetricRow & SleepRow>> = {}): RecommendSources {
  const metrics: DailyMetricRow[] = [];
  const sleeps: SleepRow[] = [];
  lastDays(DATE, 29).forEach((date, i) => {
    const o = override[date] ?? {};
    const swing = i % 2 === 0 ? -1 : 1;
    metrics.push({
      date,
      hrvNightMs: o.hrvNightMs === undefined ? 58 + 3 * swing : o.hrvNightMs,
      restingHrBpm: o.restingHrBpm === undefined ? 54 + swing : o.restingHrBpm,
      steps: 8_412,
      caloriesTotal: 2_315,
      caloriesActive: 486,
      minHrBpm: 48,
      maxHrBpm: 162,
    });
    sleeps.push({
      date,
      asleepSeconds: 7 * 3600 + 12 * 60,
      respirationBrpm: o.respirationBrpm === undefined ? 14.6 + 0.3 * swing : o.respirationBrpm,
    });
  });
  // Chỉ có dòng Hồi phục 75,7 (chưa có dòng Strain) nên Strain mục tiêu được tính lại từ Hồi phục.
  const scoreDay = scoreDayFromStoredRows(
    DATE,
    [{ kind: "recovery", value: 75.7, confidence: "full", algoVersion: "1.3.0", components: { band: "green", cap: null, components: [], flags: [] } }],
    28,
  );
  return {
    date: DATE,
    scoreDay,
    metrics,
    sleeps,
    previousStrain: new Map(),
    weightKg: 68.5,
    exerciseMinutesToday: 45,
    topSport28d: "running",
    stressDays: [],
    energyToday: null,
    weekActivities: [
      {
        date: "2026-12-08",
        zoneSeconds: [272.488, 517.955, 348.951, 241.608, 0],
        activityType: "running",
        startAt: new Date("2026-12-08T11:56:34Z"),
        durationSeconds: 1409.377,
      },
    ],
    sleepStarts: [new Date("2026-12-08T16:17:37Z")],
    vo2Max: [{ date: "2026-12-08", value: 53.1 }],
    intensityGoalMin: 150,
    trainingGoal: "improve",
  };
}

describe("buildRecommendInput: phút cường độ và mục tiêu thể lực", () => {
  it("phút cường độ tuần từ giây vùng tim của buổi tập, mục tiêu và mục tiêu thể lực lấy từ hồ sơ", () => {
    const input = buildRecommendInput(sources());
    expect(input.intensityWeek).toEqual({
      weekStart: "2026-12-07",
      goalMin: 150,
      doneMin: 18,
      zones: { z1: 5, z2: 9, z3: 6, z4: 4, z5: 0 },
    });
    expect(input.trainingGoal).toBe("improve");
  });

  it("bảng kiểm liều tập theo mục tiêu thể lực: phút cường độ, buổi sức mạnh, VO2 max gần nhất; hôm qua không có buổi nặng", () => {
    const input = buildRecommendInput(sources());
    expect(input.checklist).toEqual({
      goal: "improve",
      weekStart: "2026-12-07",
      items: [
        { code: "intensity_minutes", done: 18, target: 150, unit: "min", met: false },
        { code: "strength_sessions", done: 0, target: 2, unit: "session", met: false },
      ],
      vo2max: { value: 53.1, trend: "unknown" },
    });
    expect(input.hardSessionYesterday).toBe(false);
  });

  it("Biohacking: bảng kiểm năm mục; buổi ≥ 10 phút vùng 4–5 hôm qua thì hardSessionYesterday", () => {
    const base = sources();
    const hard = { ...base.weekActivities[0]!, date: "2026-12-10", startAt: new Date("2026-12-10T11:00:00Z"), zoneSeconds: [300, 900, 600, 480, 180] as const };
    const input = buildRecommendInput({ ...base, trainingGoal: "biohack", weekActivities: [...base.weekActivities, hard] });
    expect(input.checklist?.items.map((i) => i.code)).toEqual([
      "zone2_minutes",
      "zone2_long_sessions",
      "vo2max_sessions",
      "strength_sessions",
      "hard_late_sessions",
    ]);
    expect(input.hardSessionYesterday).toBe(true);
  });
});

describe("buildRecommendInput: ngày ốm theo nhật ký", () => {
  it("không có nhật ký: sickDates rỗng cho đầu vào y hệt khi không truyền sickDates", () => {
    expect(buildRecommendInput({ ...sources(), sickDates: new Set() })).toEqual(buildRecommendInput(sources()));
  });

  it("ngày xem không ốm: Strain mục tiêu từ Hồi phục 75,7 không có trần", () => {
    const { target } = buildRecommendInput(sources());
    expect(target).not.toBeNull();
    expect(target!.cap).toBeNull();
    expect(target!.max).toBeGreaterThan(8);
  });

  it("ngày xem ghi Ốm / mệt: sickJournal true cho recommend(); ngày ốm khác thì false", () => {
    expect(buildRecommendInput({ ...sources(), sickDates: new Set([DATE]) }).sickJournal).toBe(true);
    expect(buildRecommendInput({ ...sources(), sickDates: new Set(["2026-12-10"]) }).sickJournal).toBe(false);
    expect(buildRecommendInput(sources()).sickJournal).toBe(false);
  });

  it("ngày xem ghi Ốm / mệt: Strain mục tiêu trần 8, cận trên không vượt 8", () => {
    const { target } = buildRecommendInput({ ...sources(), sickDates: new Set([DATE]) });
    expect(target!.cap).toBe(8);
    expect(target!.max).toBe(8);
    expect(target!.min).toBeLessThanOrEqual(8);
  });

  it("ngày ốm hôm qua 10/12 (HRV 25, nhịp nghỉ 70, nhịp thở 19) không vào nền: nền như khi ngày đó không có số đo", () => {
    const sickDay = "2026-12-10";
    const outlier = { hrvNightMs: 25, restingHrBpm: 70, respirationBrpm: 19 };
    const sick = buildRecommendInput({ ...sources({ [sickDay]: outlier }), sickDates: new Set([sickDay]) });
    const missing = buildRecommendInput(
      sources({ [sickDay]: { hrvNightMs: null, restingHrBpm: null, respirationBrpm: null } }),
    );
    const counted = buildRecommendInput(sources({ [sickDay]: outlier }));
    expect(sick.baselines).toEqual(missing.baselines);
    expect(counted.baselines).not.toEqual(sick.baselines);
    // Số đo của ngày ốm vẫn hiển thị trong chuỗi 3 ngày gần nhất.
    expect(sick.recentReadings.find((r) => r.date === sickDay)?.hrvMs).toBe(25);
  });
});
