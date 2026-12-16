import type { HabitImpactItemInput, HabitImpactsInput } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import type { WeeklySummary } from "@kinetiq/contracts";
import { buildWeeklySummary, shiftDate, weekStartOf, type WeeklyDayReading, type WeeklySummaryInput } from "./build-weekly-summary.js";

const WEEK_START = "2026-12-07";
const WEEK_END = "2026-12-13";
const USER = "user-a";

const day = (date: string, over: Partial<WeeklyDayReading> = {}): WeeklyDayReading => ({
  date,
  recovery: 70,
  sleep: 80,
  hrvMs: 58,
  strain: 9.2,
  ...over,
});

const item = (id: string, name: string, over: Partial<HabitImpactItemInput> = {}): HabitImpactItemInput => ({
  id,
  key: null,
  name,
  category: "tracking",
  kind: "check",
  enabled: true,
  isPrivate: false,
  archived: false,
  createdOn: "2026-01-01",
  ...over,
});

const BIA = "11111111-1111-4111-8111-111111111111";
const THUOC = "22222222-2222-4222-8222-222222222222";

/**
 * 24 ngày nhật ký trước Chủ nhật: 8 ngày có Bia (HRV sáng hôm sau 40 ms), 16 ngày không (60 ms). Mục riêng tư
 * "Thuốc ngủ" cùng các ngày với Bia, nên nếu lọt vào tính toán sẽ ra `clear` y hệt.
 */
function habitInput(items: HabitImpactItemInput[]): HabitImpactsInput {
  const dates = Array.from({ length: 24 }, (_, i) => shiftDate(WEEK_END, -24 + i));
  const withDates = new Set(dates.filter((_, i) => i % 3 === 0));
  return {
    userId: USER,
    today: WEEK_END,
    items,
    days: dates.map((date) => ({ date, status: "filled" as const })),
    entries: [...withDates].flatMap((date) => items.map((it) => ({ date, itemId: it.id }))),
    mornings: dates.map((date) => {
      const hrv = withDates.has(date) ? 40 : 60;
      return { date: shiftDate(date, 1), recovery: null, hrv, sleep: null };
    }),
  };
}

function input(over: Partial<WeeklySummaryInput> = {}): WeeklySummaryInput {
  const days: WeeklyDayReading[] = [];
  for (let i = 0; i < 7; i++) days.push(day(shiftDate(WEEK_START, -7 + i), { recovery: 60, sleep: 75, hrvMs: 61 }));
  for (let i = 0; i < 7; i++) days.push(day(shiftDate(WEEK_START, i), { recovery: 70 + i, strain: 10.4 }));
  return {
    weekStart: WEEK_START,
    generatedAt: "2026-12-13T21:00:00+07:00",
    days,
    journalFilledDates: ["2026-12-07", "2026-12-08", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-01"],
    habitInput: habitInput([item(BIA, "Bia")]),
    deviationDays: [],
    storedAlerts: [],
    // Ba buổi trong tuần (giây vùng 1–5 thật của Garmin), một buổi tuần trước và một buổi không có số vùng tim.
    activities: [
      { date: "2026-12-06", zoneSeconds: [600, 1200, 600, 300, 0] },
      { date: "2026-12-07", zoneSeconds: [453.001, 1279.996, 1042.959, 828.004, 442] },
      { date: "2026-12-08", zoneSeconds: [272.488, 517.955, 348.951, 241.608, 0] },
      { date: "2026-12-12", zoneSeconds: [3466.983, 892.997, 471, 58, 0] },
      { date: "2026-12-12", zoneSeconds: [null, null, null, null, null] },
    ],
    intensityGoalMin: 150,
    trainingGoal: "maintain",
    ...over,
  };
}

/** Mọi số trong chuỗi (bỏ số dính chữ như `SpO2`), đổi `12,4` thành 12.4. */
function numbersIn(text: string): number[] {
  return [...text.matchAll(/(?<![\p{L}\d,])\d+(?:,\d+)?/gu)].map((m) => Number(m[0].replace(",", ".")));
}

/**
 * Mọi số có trong `summary` (trừ `messageText`): giá trị số, trị tuyệt đối, phần ngày tháng năm và số trong chuỗi.
 * Thêm chênh lệch tuần này − tuần trước của ba trung bình (tính trên chính hai số đã lưu) và 7 (số ngày một tuần).
 */
function allowedNumbers(s: WeeklySummary): Set<number> {
  const out = numbersOf(s);
  for (const avg of Object.values(s.averages)) {
    if (avg.thisWeek !== null && avg.lastWeek !== null) out.add(Math.abs(avg.thisWeek - avg.lastWeek));
  }
  out.add(7);
  return out;
}

/** Số trong một giá trị bất kỳ của `summary`. */
function numbersOf(value: unknown, out = new Set<number>()): Set<number> {
  if (typeof value === "number") {
    out.add(value);
    out.add(Math.abs(value));
  } else if (typeof value === "string") {
    for (const n of numbersIn(value.replaceAll("-", " "))) out.add(n);
  } else if (Array.isArray(value)) {
    for (const v of value) numbersOf(v, out);
  } else if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) if (k !== "messageText") numbersOf(v, out);
  }
  return out;
}

describe("buildWeeklySummary", () => {
  it("tuần 07/12–13/12/2026 đủ điểm: trung bình ba chỉ số so với tuần trước, tổng Strain, phút cường độ, số ngày nhật ký", () => {
    const s = buildWeeklySummary(input());
    expect(s.weekStart).toBe(WEEK_START);
    expect(s.weekEnd).toBe(WEEK_END);
    expect(s.averages).toEqual({
      recovery: { thisWeek: 73, lastWeek: 60 },
      sleep: { thisWeek: 80, lastWeek: 75 },
      hrv: { thisWeek: 58, lastWeek: 61 },
    });
    expect(s.strainTotal).toBe(72.8);
    expect(s.intensityWeek).toEqual({
      weekStart: WEEK_START,
      goalMin: 150,
      doneMin: 102,
      remainingMin: 48,
      zones: { z1: 70, z2: 45, z3: 31, z4: 19, z5: 7 },
    });
    expect(s.zoneGuidance).toEqual({
      goal: "maintain",
      targetPct: { easy: 75, tempo: 20, hard: 5 },
      actualPct: { easy: 67, tempo: 18, hard: 15 },
      focusZone: 2,
      reason: "base_deficit",
    });
    expect(s.messageText).toContain("Phút cường độ 102/150 (còn 48)\nTheo vùng tim: Z1 70 · Z2 45 · Z3 31 · Z4 19 · Z5 7 phút\n");
    expect(s.messageText).toContain("Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 67%, cần 75%");
    expect(s.journalDaysFilled).toBe(5);
    expect(s.messageText.split("\n")[0]).toBe("Tổng kết tuần 07/12–13/12/2026");
  });

  it("biên: tuần đầu chưa có tuần trước thì lastWeek null ở cả ba chỉ số", () => {
    const base = input();
    const s = buildWeeklySummary({ ...base, days: base.days.filter((d) => d.date >= WEEK_START) });
    expect(s.averages.recovery.lastWeek).toBeNull();
    expect(s.averages.sleep.lastWeek).toBeNull();
    expect(s.averages.hrv.lastWeek).toBeNull();
    expect(s.messageText).toContain("Hồi phục trung bình 73%\n");
  });

  it("thói quen clear vào tổng kết kèm câu liên quan tới; không có thói quen clear thì habits rỗng và tin không có mục thói quen", () => {
    const s = buildWeeklySummary(input());
    expect(s.habits.map((h) => h.name)).toEqual(["Bia"]);
        expect(s.messageText).toContain("Thói quen: Bia liên quan tới HRV sáng hôm sau thấp hơn trung bình 20 ms");

    const none = buildWeeklySummary(input({ habitInput: { ...habitInput([]), items: [] } }));
    expect(none.habits).toEqual([]);
    expect(none.messageText).toContain("Thói quen: chưa có thói quen nào liên quan rõ");
    expect(none.messageText).not.toContain("liên quan tới");
  });

  it("riêng tư: mục riêng tư không có trong tổng kết hay chữ tin", () => {
    const s = buildWeeklySummary(input({ habitInput: habitInput([item(BIA, "Bia"), item(THUOC, "Thuốc ngủ", { isPrivate: true })]) }));
    expect(JSON.stringify(s)).not.toContain("Thuốc ngủ");
    expect(s.habits.map((h) => h.itemId)).toEqual([BIA]);
  });

  it("tin: mọi số trong messageText có trong summary", () => {
    const s = buildWeeklySummary(
      input({ storedAlerts: [{ date: "2026-12-12", code: "spo2_low" }, { date: "2026-12-13", code: "spo2_low" }] }),
    );
    const known = allowedNumbers(s);
    const unknown = numbersIn(s.messageText).filter((n) => !known.has(n));
    expect(unknown).toEqual([]);
  });

  it("cảnh báo đã lưu nhóm theo mã, ngày tăng dần, bỏ ngày ngoài tuần; mã khuyên đi khám kèm câu kiểm tra với bác sĩ", () => {
    const s = buildWeeklySummary(
      input({
        storedAlerts: [
          { date: "2026-12-13", code: "spo2_low" },
          { date: "2026-12-12", code: "spo2_low" },
          { date: "2026-12-06", code: "illness" },
          { date: "2026-12-09", code: "illness" },
        ],
      }),
    );
    expect(s.alerts).toEqual([
      { code: "illness", dates: ["2026-12-09"] },
      { code: "spo2_low", dates: ["2026-12-12", "2026-12-13"] },
    ]);
    expect(s.messageText).toContain("Cảnh báo: Lưu ý Nhiều chỉ số cùng lệch nền (09/12); Nên kiểm tra với bác sĩ: SpO2 khi ngủ thấp (12/12, 13/12)");
  });

  it("lỗi: weekStart không phải Thứ Hai, hoặc habitInput.today khác Chủ nhật của tuần, thì ném RangeError", () => {
    expect(() => buildWeeklySummary(input({ weekStart: "2026-12-08" }))).toThrow(RangeError);
    expect(() => buildWeeklySummary(input({ habitInput: { ...habitInput([]), today: "2026-12-12" } }))).toThrow(RangeError);
  });

  it("weekStartOf trả Thứ Hai của tuần, kể cả khi ngày là Chủ nhật", () => {
    expect(weekStartOf("2026-12-13")).toBe("2026-12-07");
    expect(weekStartOf("2026-12-07")).toBe("2026-12-07");
  });

  it.todo("tuần không có điểm nào: ba trung bình thisWeek null, strainTotal null, tin ghi 'tuần này chưa có số'");
  it("tuần không có buổi tập nào: 0 phút, mục tiêu trong hồ sơ, khuyên bắt đầu bằng vùng 2", () => {
    const s = buildWeeklySummary(input({ activities: [], intensityGoalMin: 180, trainingGoal: "improve" }));
    expect(s.intensityWeek).toEqual({
      weekStart: WEEK_START,
      goalMin: 180,
      doneMin: 0,
      remainingMin: 180,
      zones: { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 },
    });
    expect(s.zoneGuidance).toMatchObject({ goal: "improve", actualPct: null, focusZone: 2, reason: "base_deficit" });
    expect(s.messageText).toContain("Tuần sau (mục tiêu Tăng cường): bắt đầu bằng các buổi Z2");
  });

  it("lỗi: mục tiêu phút 0 ném RangeError", () => {
    expect(() => buildWeeklySummary(input({ intensityGoalMin: 0 }))).toThrow(RangeError);
  });
  it.todo("biên: phút cường độ chưa đạt thì tin ghi 'còn thiếu N phút' với N bằng remainingMin");
  it.todo("ba thói quen clear thì chỉ giữ hai thói quen có |Δ| chia ngưỡng lớn nhất");
  it.todo("cảnh báo hrv_low_streak tính lại từ số đo khi HRV 3 ngày liền dưới nền, có ngày trong danh sách");
  it.todo("cảnh báo cùng mã, cùng ngày từ số đo và từ bảng đã lưu chỉ ghi một lần");
  it.todo("Giấc ngủ trung bình là Sleep Score Garmin của các đêm trong tuần, không phải điểm Kinetiq");
  it.todo("tin không có xét nghiệm, ghi chú tự do hay tên mục riêng tư dù đầu vào có mục kiểu note");
  it.todo("lỗi: generatedAt không có độ lệch múi giờ thì schema ném lỗi, không trả tổng kết");
});
