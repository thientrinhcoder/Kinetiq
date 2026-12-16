import { WeeklySummarySchema, type WeeklySummary } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { hasCausalWording } from "./habit-impact-logic";
import {
  FIRST_WEEKLY_SUMMARY_NOTE,
  NO_ALERTS_TEXT,
  NO_HABITS_TEXT,
  averageRow,
  habitSentences,
  nextWeekGuidance,
  summaryRows,
  weekAnnouncement,
  weekNavigation,
  weekRangeLabel,
  weekSubtitle,
  weeklyAlertLines,
  weeklyChecklist,
  weeklyZoneTimes,
} from "./weekly-summary-logic";

/** Tuần 07/12–13/12/2026 như API trả trên bản sao dữ liệu thật của admin (lưu lúc 20:11 Thứ Ba 15/12). */
const week1207: WeeklySummary = WeeklySummarySchema.parse({
  weekStart: "2026-12-07",
  weekEnd: "2026-12-13",
  generatedAt: "2026-12-15T13:11:28.141Z",
  averages: {
    recovery: { thisWeek: 68, lastWeek: 57 },
    sleep: { thisWeek: 81, lastWeek: 81 },
    hrv: { thisWeek: 55, lastWeek: 53 },
  },
  strainTotal: 51.8,
  intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 206, remainingMin: 94 },
  journalDaysFilled: 7,
  habits: [],
  alerts: [],
  messageText: "Tổng kết tuần 07/12–13/12/2026",
});

const week1130: WeeklySummary = WeeklySummarySchema.parse({
  ...week1207,
  weekStart: "2026-11-30",
  weekEnd: "2026-12-06",
  intensityWeek: null,
  alerts: [{ code: "illness", dates: ["2026-12-06"] }],
});

const rowText = (summary: WeeklySummary) =>
  summaryRows(summary).map((row) => [row.label, row.value, row.note?.text ?? null]);

describe("đầu thẻ", () => {
  it("khoảng tuần `07/12–13/12/2026`, tuần vắt qua năm ghi năm hai đầu", () => {
    expect(weekRangeLabel("2026-12-07", "2026-12-13")).toBe("07/12–13/12/2026");
    expect(weekRangeLabel("2026-12-28", "2027-01-03")).toBe("28/12/2026–03/01/2027");
  });
  it("dòng phụ ghi thứ và giờ lưu theo giờ Việt Nam", () => {
    expect(weekSubtitle(week1207)).toBe("07/12–13/12/2026 · lưu Thứ Ba 20:11");
    expect(weekSubtitle({ ...week1207, generatedAt: "2026-12-13T14:00:00.000Z" })).toBe(
      "07/12–13/12/2026 · lưu Chủ Nhật 21:00",
    );
  });
  it("chưa có tuần nào thì hẹn tổng kết đầu tiên vào Chủ Nhật 21:00", () => {
    expect(FIRST_WEEKLY_SUMMARY_NOTE).toBe("Tổng kết đầu tiên vào Chủ Nhật 21:00");
  });
});

describe("dòng số", () => {
  it("sáu dòng của tuần đủ dữ liệu", () => {
    expect(rowText(week1207)).toEqual([
      ["Hồi phục trung bình", "68%", "Cao hơn 11 so với tuần trước (57%)"],
      ["Giấc ngủ trung bình", "81 điểm", "Bằng tuần trước (81)"],
      ["HRV trung bình", "55 ms", "Cao hơn 2 ms so với tuần trước (53 ms)"],
      ["Tổng Strain", "51,8", null],
      ["Phút cường độ", "206/300 phút", "còn 94 phút"],
      ["Ngày đã ghi nhật ký", "7/7", null],
    ]);
  });
  it("giảm so với tuần trước: `Thấp hơn 3 so với tuần trước (87)`, mũi tên xuống", () => {
    expect(averageRow("sleep", { thisWeek: 84.09, lastWeek: 87.06 }).note).toEqual({
      text: "Thấp hơn 3 so với tuần trước (87)",
      trend: "down",
    });
  });
  it("chênh lệch tính trên hai số đã làm tròn (68,6 − 57,4 → 69 − 57 = 12)", () => {
    const row = averageRow("recovery", { thisWeek: 68.63, lastWeek: 57.4 });
    expect(row.value).toBe("69%");
    expect(row.note?.text).toBe("Cao hơn 12 so với tuần trước (57%)");
  });
  it("tuần đầu (không có tuần trước) bỏ dòng so sánh", () => {
    expect(averageRow("hrv", { thisWeek: 55.4, lastWeek: null }).note).toBeUndefined();
  });
  it("tuần này chưa có điểm hiện `—` và `Tuần này chưa có điểm.`", () => {
    expect(averageRow("recovery", { thisWeek: null, lastWeek: 57 })).toMatchObject({
      value: "—",
      note: { text: "Tuần này chưa có điểm." },
    });
  });
  it("phút cường độ null và Strain null đều có chữ thay thế", () => {
    const rows = summaryRows({ ...week1130, strainTotal: null });
    expect(rows.find((row) => row.key === "intensity")).toMatchObject({
      value: "—",
      note: { text: "Chưa đủ số ngày để tính tổng tuần." },
    });
    expect(rows.find((row) => row.key === "strain")).toMatchObject({ value: "—", strain: false });
  });
  it("đã đạt mục tiêu tuần", () => {
    const done = summaryRows({
      ...week1207,
      intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 312, remainingMin: 0 },
    });
    expect(done.find((row) => row.key === "intensity")).toMatchObject({
      value: "312/300 phút",
      note: { text: "đã đạt mục tiêu tuần" },
    });
  });
});

describe("thói quen và cảnh báo", () => {
  it("không có thói quen rõ, không có cảnh báo", () => {
    expect(habitSentences(week1207)).toEqual([]);
    expect(weeklyAlertLines(week1207.alerts)).toEqual([]);
    expect(NO_HABITS_TEXT).toBe("Chưa có thói quen nào liên quan rõ.");
    expect(NO_ALERTS_TEXT).toBe("Không có cảnh báo nào.");
  });
  it("cảnh báo ghi mức bằng chữ và các ngày bật", () => {
    expect(
      weeklyAlertLines([
        { code: "spo2_low", dates: ["2026-12-12", "2026-12-13"] },
        { code: "hrv_low_streak", dates: ["2026-12-09", "2026-12-10", "2026-12-11"] },
        { code: "illness", dates: ["2026-12-06"] },
      ]),
    ).toEqual([
      { code: "spo2_low", level: "doctor", text: "Nên kiểm tra với bác sĩ: SpO2 khi ngủ thấp · 12/12, 13/12" },
      { code: "hrv_low_streak", level: "notice", text: "Lưu ý: HRV thấp hơn mức nền · 09/12, 10/12, 11/12" },
      { code: "illness", level: "warning", text: "Lưu ý: Nhiều chỉ số cùng lệch nền · 06/12" },
    ]);
  });
  it("chữ của thẻ không nói nhân quả", () => {
    const lines = [
      ...rowText(week1207).flat(),
      ...weeklyAlertLines([{ code: "rhr_very_high", dates: ["2026-12-10"] }]).map((line) => line.text),
      NO_HABITS_TEXT,
      NO_ALERTS_TEXT,
      FIRST_WEEKLY_SUMMARY_NOTE,
    ];
    for (const line of lines) if (line) expect(hasCausalWording(line), line).toBe(false);
  });
  it.todo("câu thói quen của API hiện nguyên văn, tối đa hai câu, theo thứ tự API trả");
});

describe("đổi tuần", () => {
  const list = [week1207, week1130];
  it("tuần mới nhất: nút tuần sau tắt, nút tuần trước nêu khoảng tuần", () => {
    expect(weekNavigation(list, 0)).toEqual({
      older: { disabled: false, label: "Tuần trước, 30/11–06/12/2026" },
      newer: { disabled: true, label: "Không có tuần sau" },
    });
  });
  it("tuần cũ nhất đã tải: nút tuần trước tắt", () => {
    expect(weekNavigation(list, 1)).toEqual({
      older: { disabled: true, label: "Không có tuần trước" },
      newer: { disabled: false, label: "Tuần sau, 07/12–13/12/2026" },
    });
  });
  it("vùng aria-live đọc khoảng tuần mới", () => {
    expect(weekAnnouncement(week1130)).toBe("Tổng kết tuần 30/11–06/12/2026");
  });
});

describe("vùng tim của tuần", () => {
  /** Tuần 07/12–13/12/2026 sau khi có phút theo vùng (`weekly:run --week 2026-12-07` trên DB thật). */
  const withZones = WeeklySummarySchema.parse({
    ...week1207,
    intensityWeek: {
      weekStart: "2026-12-07",
      goalMin: 150,
      doneMin: 122,
      remainingMin: 28,
      zones: { z1: 80, z2: 54, z3: 36, z4: 25, z5: 7 },
    },
    zoneGuidance: {
      goal: "maintain",
      targetPct: { easy: 75, tempo: 20, hard: 5 },
      actualPct: { easy: 66, tempo: 18, hard: 16 },
      focusZone: 2,
      reason: "base_deficit",
    },
  });

  it("phút Z1–Z5 thành năm hàng vùng", () => {
    expect(weeklyZoneTimes(withZones)?.map((z) => z.minutes)).toEqual([80, 54, 36, 25, 7]);
  });

  it("tổng kết cũ không có zones hoặc chưa tính tuần thì ẩn thanh vùng", () => {
    expect(weeklyZoneTimes(week1207)).toBeNull();
    expect(weeklyZoneTimes(week1130)).toBeNull();
  });

  it("khối Tuần sau nên tập: câu giống tin Telegram và bảng tuần này so với mục tiêu", () => {
    const guidance = nextWeekGuidance(withZones);
    expect(guidance?.sentence).toBe("Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%");
    expect(guidance?.rows).toEqual([
      { key: "easy", label: "Z1–Z2 · nền hiếu khí", actual: "66%", target: "75%", focus: true },
      { key: "tempo", label: "Z3 · tempo", actual: "18%", target: "20%", focus: false },
      { key: "hard", label: "Z4–Z5 · cường độ cao", actual: "16%", target: "5%", focus: false },
    ]);
  });

  it("tuần chưa có phút thì tỷ lệ tuần này là `—`; lý do cân đối không đánh dấu nhóm nào", () => {
    const empty = nextWeekGuidance({
      zoneGuidance: { ...withZones.zoneGuidance!, actualPct: null, reason: "balanced" },
    });
    expect(empty?.sentence).toBe("Tuần sau (mục tiêu Duy trì): giữ phân bố vùng tim như tuần này");
    expect(empty?.rows.map((row) => [row.actual, row.focus])).toEqual([
      ["—", false],
      ["—", false],
      ["—", false],
    ]);
  });

  it("tổng kết không có zoneGuidance thì không có khối", () => {
    expect(nextWeekGuidance(week1207)).toBeNull();
    expect(nextWeekGuidance({ zoneGuidance: null })).toBeNull();
  });
});

describe("liều tập tuần này", () => {
  /** Bảng kiểm Biohacking tuần 07/12–13/12/2026 trên dữ liệu thật (báo cáo backend, khớp ví dụ của đặc tả). */
  const biohackChecklist = {
    goal: "biohack" as const,
    weekStart: "2026-12-07",
    items: [
      { code: "zone2_minutes" as const, done: 54, target: 180, unit: "min" as const, met: false },
      { code: "zone2_long_sessions" as const, done: 0, target: 3, unit: "session" as const, met: false },
      { code: "vo2max_sessions" as const, done: 0, target: 1, unit: "session" as const, met: false },
      { code: "strength_sessions" as const, done: 1, target: 2, unit: "session" as const, met: false },
      { code: "hard_late_sessions" as const, done: 0, target: 0, unit: "session" as const, met: true },
    ],
    vo2max: { value: 54.5, trend: "up" as const },
  };
  const biohackGuidance = {
    goal: "biohack" as const,
    targetPct: { easy: 80, tempo: 5, hard: 15 },
    actualPct: { easy: 66, tempo: 18, hard: 16 },
    focusZone: 5 as const,
    reason: "vo2max_due" as const,
  };
  const biohackWeek = WeeklySummarySchema.parse({ ...week1207, zoneGuidance: biohackGuidance, checklist: biohackChecklist });

  it("Biohacking: mỗi mục một hàng có số và chữ đạt/chưa đạt, VO2max kèm xu hướng", () => {
    const checklist = weeklyChecklist(biohackWeek);
    expect(checklist?.rows.map((row) => [row.label, row.value, row.status])).toEqual([
      ["Vùng 2", "54/180 phút", "chưa đạt"],
      ["Buổi vùng 2 dài", "0/3", "chưa đạt"],
      ["Buổi VO2max", "0/1", "chưa đạt"],
      ["Buổi sức mạnh", "1/2", "chưa đạt"],
      ["Buổi nặng sát giờ ngủ", "0", "đạt"],
    ]);
    expect(checklist?.vo2max).toBe("54,5 · đang tăng");
  });

  it("VO2max xu hướng chưa rõ chỉ ghi số; chưa có số đo thì `—`", () => {
    const unknown = weeklyChecklist({ checklist: { ...biohackChecklist, vo2max: { value: 54.5, trend: "unknown" } } });
    expect(unknown?.vo2max).toBe("54,5");
    const none = weeklyChecklist({ checklist: { ...biohackChecklist, vo2max: { value: null, trend: "unknown" } } });
    expect(none?.vo2max).toBe("—");
  });

  it("Duy trì: phút cường độ và buổi sức mạnh, mục đã đạt ghi `đạt`", () => {
    const checklist = weeklyChecklist({
      checklist: {
        goal: "maintain",
        weekStart: "2026-12-07",
        items: [
          { code: "intensity_minutes", done: 160, target: 150, unit: "min", met: true },
          { code: "strength_sessions", done: 1, target: 2, unit: "session", met: false },
        ],
        vo2max: { value: 54.5, trend: "flat" },
      },
    });
    expect(checklist?.rows.map((row) => [row.label, row.value, row.met, row.status])).toEqual([
      ["Phút cường độ", "160/150 phút", true, "đạt"],
      ["Buổi sức mạnh", "1/2", false, "chưa đạt"],
    ]);
    expect(checklist?.vo2max).toBe("54,5 · ổn định");
  });

  it("tổng kết cũ không có bảng kiểm thì không có khối", () => {
    expect(weeklyChecklist(week1207)).toBeNull();
    expect(weeklyChecklist({ checklist: null })).toBeNull();
  });

  it("Biohacking có bảng kiểm: câu tuần sau theo liều tập, bỏ bảng tỷ lệ", () => {
    const guidance = nextWeekGuidance(biohackWeek);
    expect(guidance?.sentence).toBe("Tuần sau (mục tiêu Biohacking): thêm buổi hiệp ngắn Z5, tuần này chưa có buổi VO2max");
    expect(guidance?.rows).toEqual([]);
    const base = nextWeekGuidance({ ...biohackWeek, zoneGuidance: { ...biohackGuidance, focusZone: 2, reason: "base_deficit" } });
    expect(base?.sentence).toBe("Tuần sau (mục tiêu Biohacking): thêm buổi Z2 dài liên tục");
  });

  it("Biohacking chưa có bảng kiểm (tổng kết cũ) giữ bảng tỷ lệ; Duy trì có bảng kiểm vẫn giữ bảng tỷ lệ", () => {
    expect(nextWeekGuidance({ zoneGuidance: biohackGuidance })?.rows).toHaveLength(3);
    const maintain = nextWeekGuidance({
      zoneGuidance: { ...biohackGuidance, goal: "maintain", targetPct: { easy: 75, tempo: 20, hard: 5 }, reason: "balanced" },
      checklist: { ...biohackChecklist, goal: "maintain", items: [] },
    });
    expect(maintain?.rows).toHaveLength(3);
  });

  it("Tăng cường tải giảm: tăng dần thời lượng buổi Z2", () => {
    const guidance = nextWeekGuidance({
      zoneGuidance: { ...biohackGuidance, goal: "improve", targetPct: { easy: 80, tempo: 0, hard: 20 }, focusZone: 2, reason: "build_load" },
    });
    expect(guidance?.sentence).toBe("Tuần sau (mục tiêu Tăng cường): tăng dần thời lượng buổi Z2 để kéo tải lên");
    expect(guidance?.rows.some((row) => row.focus)).toBe(false);
  });
});
