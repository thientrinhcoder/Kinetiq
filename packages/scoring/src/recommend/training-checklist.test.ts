import { TrainingChecklistSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { checklistWeekStart, hadHardSessionOn, trainingChecklist, type ChecklistSession, type TrainingChecklistInput } from "./training-checklist.js";

const ms = (iso: string): number => Date.parse(iso);

/** Tuần thật 07/12–13/12/2026 (Garmin): giây vùng 1–5, giờ bắt đầu UTC, thời lượng giây; thêm buổi 14/12 tuần sau. */
const REAL_WEEK: ChecklistSession[] = [
  { date: "2026-12-07", activityType: "boxing", startMs: ms("2026-12-07T11:24:59Z"), durationSec: 3872, zoneSeconds: [453.001, 1279.996, 1042.959, 828.004, 442] },
  { date: "2026-12-08", activityType: "running", startMs: ms("2026-12-08T11:56:34Z"), durationSec: 1409.377, zoneSeconds: [272.488, 517.955, 348.951, 241.608, 0] },
  { date: "2026-12-12", activityType: "strength_training", startMs: ms("2026-12-12T02:17:33Z"), durationSec: 5607, zoneSeconds: [3466.983, 892.997, 471, 58, 0] },
  { date: "2026-12-12", activityType: "walking", startMs: ms("2026-12-12T10:30:20Z"), durationSec: 1007, zoneSeconds: [0, 0, 0, 0, 0] },
  { date: "2026-12-13", activityType: "running", startMs: ms("2026-12-13T10:24:18Z"), durationSec: 1804.14, zoneSeconds: [606.812, 522.019, 297.985, 349.916, 0] },
  { date: "2026-12-14", activityType: "running", startMs: ms("2026-12-14T11:39:57Z"), durationSec: 1757.9, zoneSeconds: [585.938, 929.966, 9.999, 0, 0] },
];
/** Giờ bắt đầu giấc ngủ chính thật các đêm 07/12–14/12 (UTC). */
const REAL_SLEEPS = [
  "2026-12-07T17:21:44Z",
  "2026-12-08T16:17:37Z",
  "2026-12-09T17:27:44Z",
  "2026-12-10T15:59:19Z",
  "2026-12-11T16:05:02Z",
  "2026-12-12T17:10:58Z",
  "2026-12-13T16:00:02Z",
  "2026-12-14T16:08:48Z",
].map(ms);
const REAL_VO2 = [
  { date: "2026-11-16", value: 51.7 },
  { date: "2026-12-08", value: 53.1 },
  { date: "2026-12-13", value: 54.5 },
];

const input = (over: Partial<TrainingChecklistInput> = {}): TrainingChecklistInput => ({
  goal: "biohack",
  date: "2026-12-13",
  intensityWeek: { goalMin: 150, doneMin: 122 },
  sessions: REAL_WEEK,
  sleepStartsMs: REAL_SLEEPS,
  vo2Max: REAL_VO2,
  ...over,
});

/** Buổi giả định trong tuần 07/12: `startIso` giờ UTC, `zonesMin` phút vùng 1–5. */
const session = (date: string, startIso: string, durationMin: number, zonesMin: [number, number, number, number, number], activityType: string | null = "running"): ChecklistSession => ({
  date,
  activityType,
  startMs: ms(startIso),
  durationSec: durationMin * 60,
  zoneSeconds: zonesMin.map((m) => m * 60) as unknown as ChecklistSession["zoneSeconds"],
});

const item = (c: ReturnType<typeof trainingChecklist>, code: string) => c.items.find((i) => i.code === code);

describe("trainingChecklist: tuần thật 07/12–13/12/2026, Biohacking", () => {
  it("vùng 2 54/180, buổi dài 0/3, VO2max 0/1, sức mạnh 1/2, buổi nặng sát giờ ngủ 0 (đạt), VO2max 54,5", () => {
    const c = trainingChecklist(input());
    expect(c).toEqual({
      goal: "biohack",
      weekStart: "2026-12-07",
      items: [
        { code: "zone2_minutes", done: 54, target: 180, unit: "min", met: false },
        { code: "zone2_long_sessions", done: 0, target: 3, unit: "session", met: false },
        { code: "vo2max_sessions", done: 0, target: 1, unit: "session", met: false },
        { code: "strength_sessions", done: 1, target: 2, unit: "session", met: false },
        { code: "hard_late_sessions", done: 0, target: 0, unit: "session", met: true },
      ],
      // 16/11 51,7 → 13/12 54,5: Δ 2,8 ≥ 0,5 trong 28 ngày.
      vo2max: { value: 54.5, trend: "up" },
    });
    expect(TrainingChecklistSchema.parse(c)).toEqual(c);
  });

  it("tính tới ngày xem: thứ Ba 08/12 chỉ có Boxing và buổi chạy, VO2max gần nhất 53,1", () => {
    const c = trainingChecklist(input({ date: "2026-12-08" }));
    expect(item(c, "zone2_minutes")?.done).toBe(30); // (1279,996 + 517,955) / 60 = 29,97
    expect(item(c, "strength_sessions")?.done).toBe(0);
    expect(c.vo2max.value).toBe(53.1);
  });

  it("buổi tuần sau (14/12) không tính vào tuần 07/12", () => {
    expect(item(trainingChecklist(input()), "zone2_minutes")?.done).toBe(54);
    const next = trainingChecklist(input({ date: "2026-12-14" }));
    expect(next.weekStart).toBe("2026-12-14");
    expect(item(next, "zone2_minutes")?.done).toBe(15); // 929,966 / 60 = 15,499
  });
});

describe("trainingChecklist: từng mục", () => {
  const week = (sessions: ChecklistSession[], over: Partial<TrainingChecklistInput> = {}) =>
    trainingChecklist(input({ sessions, sleepStartsMs: [], vo2Max: [], ...over }));

  it("zone2_minutes: cộng giây vùng 2 rồi làm tròn một lần; vùng thiếu, âm tính 0; đủ 180 phút thì đạt", () => {
    const c = week([
      session("2026-12-08", "2026-12-08T11:00:00Z", 100, [5, 90, 5, 0, 0]),
      session("2026-12-10", "2026-12-10T11:00:00Z", 100, [5, 90, 5, 0, 0]),
      { ...session("2026-12-11", "2026-12-11T11:00:00Z", 10, [0, 0, 0, 0, 0]), zoneSeconds: [null, -60, null, null, null] },
    ]);
    expect(item(c, "zone2_minutes")).toEqual({ code: "zone2_minutes", done: 180, target: 180, unit: "min", met: true });
  });

  it("zone2_long_sessions: ≥ 45 phút và ≥ 50% ở vùng 2; 44 phút hay 49% vùng 2 thì không tính", () => {
    const c = week([
      session("2026-12-07", "2026-12-07T11:00:00Z", 45, [0, 23, 22, 0, 0]), // 51% vùng 2, đúng 45 phút
      session("2026-12-08", "2026-12-08T11:00:00Z", 44, [0, 44, 0, 0, 0]), // ngắn 1 phút
      session("2026-12-09", "2026-12-09T11:00:00Z", 100, [0, 49, 51, 0, 0]), // 49% vùng 2
      session("2026-12-10", "2026-12-10T11:00:00Z", 60, [0, 30, 30, 0, 0]), // đúng 50%
      session("2026-12-11", "2026-12-11T11:00:00Z", 90, [10, 70, 10, 0, 0]),
    ]);
    expect(item(c, "zone2_long_sessions")).toMatchObject({ done: 3, target: 3, met: true });
  });

  it("vo2max_sessions: buổi có ≥ 10 phút vùng 5; 9 phút thì chưa", () => {
    expect(item(week([session("2026-12-08", "2026-12-08T11:00:00Z", 45, [10, 10, 5, 11, 9])]), "vo2max_sessions")).toMatchObject({ done: 0, met: false });
    expect(item(week([session("2026-12-08", "2026-12-08T11:00:00Z", 45, [10, 10, 5, 10, 10])]), "vo2max_sessions")).toMatchObject({ done: 1, met: true });
  });

  it("strength_sessions: chỉ môn nhóm sức mạnh (strength_training), boxing hay hiit không tính", () => {
    const c = week([
      session("2026-12-08", "2026-12-08T02:00:00Z", 60, [40, 15, 5, 0, 0], "strength_training"),
      session("2026-12-09", "2026-12-09T02:00:00Z", 60, [40, 15, 5, 0, 0], "boxing"),
      session("2026-12-10", "2026-12-10T02:00:00Z", 30, [10, 10, 5, 5, 0], "hiit"),
      session("2026-12-11", "2026-12-11T02:00:00Z", 30, [10, 10, 5, 5, 0], null),
      session("2026-12-12", "2026-12-12T02:00:00Z", 50, [40, 10, 0, 0, 0], "strength_training"),
    ]);
    expect(item(c, "strength_sessions")).toMatchObject({ done: 2, target: 2, met: true });
  });

  it("hard_late_sessions: buổi ≥ 10 phút vùng 4–5 kết thúc chưa tới 3 giờ trước giấc ngủ chính đêm đó", () => {
    // Buổi 19:00–20:00 giờ Việt Nam (12:00–13:00 UTC), 12 phút vùng 4–5; ngủ 22:59 → cách 2 giờ 59 phút: tính.
    const late = session("2026-12-08", "2026-12-08T12:00:00Z", 60, [10, 20, 18, 8, 4]);
    expect(item(week([late], { sleepStartsMs: [ms("2026-12-08T15:59:00Z")] }), "hard_late_sessions")).toEqual({
      code: "hard_late_sessions",
      done: 1,
      target: 0,
      unit: "session",
      met: false,
    });
    // Ngủ 23:00 → cách đúng 3 giờ: không tính.
    expect(item(week([late], { sleepStartsMs: [ms("2026-12-08T16:00:00Z")] }), "hard_late_sessions")).toMatchObject({ done: 0, met: true });
    // Chỉ 9 phút vùng 4–5: không phải buổi nặng.
    const easy = session("2026-12-08", "2026-12-08T12:00:00Z", 60, [10, 25, 16, 5, 4]);
    expect(item(week([easy], { sleepStartsMs: [ms("2026-12-08T13:30:00Z")] }), "hard_late_sessions")?.done).toBe(0);
  });

  it("hard_late_sessions: chưa có giấc ngủ đêm đó thì không đếm; giấc ngủ trước buổi hay sau 24 giờ không phải đêm đó", () => {
    const late = session("2026-12-08", "2026-12-08T12:00:00Z", 60, [10, 20, 18, 8, 4]);
    expect(item(week([late]), "hard_late_sessions")?.done).toBe(0);
    const before = ms("2026-12-07T16:00:00Z");
    const dayAfter = ms("2026-12-09T14:00:00Z");
    expect(item(week([late], { sleepStartsMs: [before, dayAfter] }), "hard_late_sessions")?.done).toBe(0);
    // Có nhiều giấc ngủ sau buổi: lấy giấc gần nhất.
    expect(item(week([late], { sleepStartsMs: [dayAfter, ms("2026-12-08T14:30:00Z")] }), "hard_late_sessions")?.done).toBe(1);
  });

  it("vo2max: không có số trong 28 ngày thì value null, trend unknown; một lần đo thì có số nhưng chưa biết xu hướng", () => {
    expect(week([]).vo2max).toEqual({ value: null, trend: "unknown" });
    expect(week([], { vo2Max: [{ date: "2026-11-10", value: 50 }] }).vo2max).toEqual({ value: null, trend: "unknown" });
    expect(week([], { vo2Max: [{ date: "2026-12-10", value: 54.5 }] }).vo2max).toEqual({ value: 54.5, trend: "unknown" });
    expect(week([], { vo2Max: [{ date: "2026-11-20", value: 54.3 }, { date: "2026-12-10", value: 54.5 }] }).vo2max).toEqual({ value: 54.5, trend: "flat" });
  });
});

describe("trainingChecklist: theo mục tiêu", () => {
  it("Duy trì và Tăng cường: phút cường độ (mục tiêu hồ sơ) và buổi sức mạnh", () => {
    for (const goal of ["maintain", "improve"] as const) {
      const c = trainingChecklist(input({ goal }));
      expect(c.items).toEqual([
        { code: "intensity_minutes", done: 122, target: 150, unit: "min", met: false },
        { code: "strength_sessions", done: 1, target: 2, unit: "session", met: false },
      ]);
      expect(c.vo2max.value).toBe(54.5);
      expect(TrainingChecklistSchema.parse(c)).toEqual(c);
    }
  });
  it("Duy trì: đủ phút cường độ thì đạt", () => {
    const c = trainingChecklist(input({ goal: "maintain", intensityWeek: { goalMin: 150, doneMin: 150 } }));
    expect(c.items[0]).toMatchObject({ met: true });
  });
});

describe("trainingChecklist: lỗi đầu vào", () => {
  it("ngày sai dạng, mục tiêu phút 0, phút âm, thời lượng âm, giờ không hữu hạn thì ném RangeError", () => {
    expect(() => trainingChecklist(input({ date: "13/12/2026" }))).toThrow(RangeError);
    expect(() => trainingChecklist(input({ intensityWeek: { goalMin: 0, doneMin: 0 } }))).toThrow(RangeError);
    expect(() => trainingChecklist(input({ intensityWeek: { goalMin: 150, doneMin: -1 } }))).toThrow(RangeError);
    expect(() => trainingChecklist(input({ sessions: [{ ...REAL_WEEK[0]!, durationSec: -1 }] }))).toThrow(RangeError);
    expect(() => trainingChecklist(input({ sessions: [{ ...REAL_WEEK[0]!, startMs: Number.NaN }] }))).toThrow(RangeError);
    expect(() => trainingChecklist(input({ sleepStartsMs: [Number.POSITIVE_INFINITY] }))).toThrow(RangeError);
  });
});

describe("tiện ích", () => {
  it("checklistWeekStart trả Thứ Hai, kể cả Chủ nhật", () => {
    expect(checklistWeekStart("2026-12-13")).toBe("2026-12-07");
    expect(checklistWeekStart("2026-12-07")).toBe("2026-12-07");
  });
  it("hadHardSessionOn: Boxing 07/12 có 21 phút vùng 4–5; buổi chạy 13/12 chỉ 6 phút", () => {
    expect(hadHardSessionOn(REAL_WEEK, "2026-12-07")).toBe(true);
    expect(hadHardSessionOn(REAL_WEEK, "2026-12-13")).toBe(false);
    expect(hadHardSessionOn(REAL_WEEK, "2026-12-09")).toBe(false);
  });
});
