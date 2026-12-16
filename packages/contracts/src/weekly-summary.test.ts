import { describe, expect, it } from "vitest";
import { WeeklySummarySchema } from "./weekly-summary.js";

const week = {
  weekStart: "2026-12-07",
  weekEnd: "2026-12-13",
  generatedAt: "2026-12-13T21:00:00+07:00",
  averages: {
    recovery: { thisWeek: 64.3, lastWeek: 58.1 },
    sleep: { thisWeek: 78.6, lastWeek: 80.2 },
    hrv: { thisWeek: 52.4, lastWeek: null },
  },
  strainTotal: 71.6,
  intensityWeek: {
    weekStart: "2026-12-07",
    goalMin: 150,
    doneMin: 169,
    remainingMin: 0,
    zones: { z1: 42, z2: 118, z3: 35, z4: 12, z5: 4 },
  },
  zoneGuidance: {
    goal: "maintain",
    targetPct: { easy: 75, tempo: 20, hard: 5 },
    actualPct: { easy: 76, tempo: 17, hard: 7 },
    focusZone: 3,
    reason: "tempo_deficit",
  },
  journalDaysFilled: 6,
  habits: [],
  alerts: [{ code: "hrv_low_streak", dates: ["2026-12-10", "2026-12-11"] }],
  messageText: "Tổng kết tuần 07/12–13/12/2026: Hồi phục trung bình 64%, cao hơn tuần trước 6 điểm.",
};

describe("weekly-summary: tuần", () => {
  it("tuần 07/12–13/12/2026 hợp lệ; weekStart không phải Thứ Hai bị từ chối", () => {
    expect(WeeklySummarySchema.safeParse(week).success).toBe(true);
    expect(WeeklySummarySchema.safeParse({ ...week, weekStart: "2026-12-08", weekEnd: "2026-12-14" }).success).toBe(false);
  });
  it("tổng kết cũ không có zones và zoneGuidance vẫn hợp lệ", () => {
    const { zoneGuidance: _drop, ...old } = week;
    const { zones: _zones, ...intensityWeek } = week.intensityWeek;
    expect(WeeklySummarySchema.safeParse({ ...old, intensityWeek }).success).toBe(true);
  });
  it("lỗi: focusZone 6 hoặc phần trăm 101 bị từ chối", () => {
    expect(WeeklySummarySchema.safeParse({ ...week, zoneGuidance: { ...week.zoneGuidance, focusZone: 6 } }).success).toBe(false);
    const actualPct = { easy: 101, tempo: 0, hard: 0 };
    expect(WeeklySummarySchema.safeParse({ ...week, zoneGuidance: { ...week.zoneGuidance, actualPct } }).success).toBe(false);
  });
  it("bảng kiểm liều tập: tuần thật Biohacking hợp lệ; tổng kết cũ không có checklist vẫn hợp lệ; tuần khác bị từ chối", () => {
    const checklist = {
      goal: "biohack",
      weekStart: "2026-12-07",
      items: [
        { code: "zone2_minutes", done: 54, target: 180, unit: "min", met: false },
        { code: "zone2_long_sessions", done: 0, target: 3, unit: "session", met: false },
        { code: "vo2max_sessions", done: 0, target: 1, unit: "session", met: false },
        { code: "strength_sessions", done: 1, target: 2, unit: "session", met: false },
        { code: "hard_late_sessions", done: 0, target: 0, unit: "session", met: true },
      ],
      vo2max: { value: 54.5, trend: "up" },
    };
    expect(WeeklySummarySchema.safeParse({ ...week, checklist }).success).toBe(true);
    expect(WeeklySummarySchema.safeParse({ ...week, checklist: null }).success).toBe(true);
    expect(WeeklySummarySchema.safeParse(week).success).toBe(true);
    expect(WeeklySummarySchema.safeParse({ ...week, checklist: { ...checklist, weekStart: "2026-11-30" } }).success).toBe(false);
  });
  it.todo("weekEnd khác weekStart + 6 ngày bị từ chối");
  it.todo("biên: tuần đầu chưa có tuần trước thì lastWeek null ở cả ba chỉ số");
  it.todo("journalDaysFilled 8 bị từ chối, 0 và 7 được nhận");
  it.todo("intensityWeek của tuần khác bị từ chối");
});

describe("weekly-summary: thói quen và cảnh báo", () => {
  it.todo("ba thói quen bị từ chối; thói quen không có chỉ số clear bị từ chối");
  it.todo("không có thói quen clear thì habits rỗng vẫn hợp lệ");
  it.todo("cảnh báo có ngày ngoài tuần bị từ chối");
  it.todo("cùng mã cảnh báo hai dòng bị từ chối; ngày không tăng dần bị từ chối");
  it.todo("messageText rỗng bị từ chối");
});

describe("weekly-summary: danh sách", () => {
  it.todo("tuần mới nhất ở đầu được nhận; tuần cũ trước tuần mới bị từ chối");
  it.todo("hơn 12 tuần bị từ chối");
});
