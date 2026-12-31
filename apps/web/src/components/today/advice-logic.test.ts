import type { DayAdvice, TrainingPrescription } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import {
  activityZoneCaption,
  adviceHeading,
  adviceWindowAt,
  eveningStrainCaption,
  fallbackNotice,
  formatIntensity,
  formatTargetStrain,
  intensityWeekCaption,
  journalNotice,
  morningZoneLine,
  openWindowsAt,
  parseKhungParam,
  prescriptionTitle,
  safetyTitle,
  showsWindowSwitch,
  sourceLabel,
  spokenFigure,
  strainProgress,
  summaryDayOf,
  visibleSectionLines,
  windowHref,
  windowOptions,
} from "./advice-logic";

const at = (clock: string, date = "2026-12-15") => Date.parse(`${date}T${clock}:00+07:00`);

const prescription: TrainingPrescription = {
  sport: "running",
  label: "Chạy bộ",
  durationMin: { min: 45, max: 60 },
  intensity: { mode: "hr", zone: 4, bpm: { min: 151, max: 169 } },
  targetStrain: { min: 12.7, max: 15.7 },
  strainSoFar: null,
};

describe("khung theo giờ Việt Nam", () => {
  it("07:30 là khung sáng của hôm nay", () => {
    expect(adviceWindowAt(at("07:30"))).toEqual({ date: "2026-12-15", window: "morning" });
  });

  it("biên 07:00, 15:59, 16:00, 20:59, 21:00, 23:59", () => {
    expect(adviceWindowAt(at("07:00")).window).toBe("morning");
    expect(adviceWindowAt(at("15:59")).window).toBe("morning");
    expect(adviceWindowAt(at("16:00")).window).toBe("training");
    expect(adviceWindowAt(at("20:59")).window).toBe("training");
    expect(adviceWindowAt(at("21:00")).window).toBe("evening");
    expect(adviceWindowAt(at("23:59"))).toEqual({ date: "2026-12-15", window: "evening" });
  });

  it("00:00 tới 06:59 là tổng kết của hôm qua, kể cả qua tháng và năm", () => {
    expect(adviceWindowAt(at("06:00"))).toEqual({ date: "2026-12-14", window: "evening" });
    expect(adviceWindowAt(at("00:00"))).toEqual({ date: "2026-12-14", window: "evening" });
    expect(adviceWindowAt(at("06:59", "2027-01-01"))).toEqual({ date: "2026-12-31", window: "evening" });
  });

  it("không phụ thuộc múi giờ máy: 00:30 UTC là 07:30 giờ Việt Nam", () => {
    expect(adviceWindowAt(Date.parse("2026-12-15T00:30:00Z"))).toEqual({ date: "2026-12-15", window: "morning" });
  });
});

describe("khoá khung chưa tới", () => {
  it("07:30 chỉ mở Sáng; 16:30 mở Sáng và Chiều; 21:30 mở cả ba", () => {
    expect(openWindowsAt("2026-12-15", at("07:30"))).toEqual(["morning"]);
    expect(openWindowsAt("2026-12-15", at("16:30"))).toEqual(["morning", "training"]);
    expect(openWindowsAt("2026-12-15", at("21:30"))).toEqual(["morning", "training", "evening"]);
  });

  it("06:00 hôm nay chưa có khung nào; ngày đã qua chỉ có Tối; ngày tương lai không có gì", () => {
    expect(openWindowsAt("2026-12-15", at("06:00"))).toEqual([]);
    expect(openWindowsAt("2026-12-14", at("06:00"))).toEqual(["evening"]);
    expect(openWindowsAt("2026-12-16", at("21:30"))).toEqual([]);
  });

  it("07:30: Sáng đang xem, Chiều và Tối khoá theo availableWindows của API", () => {
    const options = windowOptions({ date: "2026-12-15", window: "morning", availableWindows: ["morning"] });
    expect(options.map((o) => [o.window, o.current, o.locked])).toEqual([
      ["morning", true, false],
      ["training", false, true],
      ["evening", false, true],
    ]);
    expect(options.map((o) => `${o.label} ${o.start}`)).toEqual(["Sáng 07:00", "Chiều 16:00", "Tối 21:00"]);
  });

  it("16:30 xem lại khung Sáng: Chiều không khoá, Tối khoá", () => {
    const options = windowOptions({ date: "2026-12-15", window: "morning", availableWindows: ["morning", "training"] });
    expect(options.find((o) => o.window === "training")?.locked).toBe(false);
    expect(options.find((o) => o.window === "evening")?.locked).toBe(true);
  });

  it("đồng hồ máy chưa tới khung thì khoá dù API liệt kê; khung đang xem không bao giờ khoá", () => {
    const advice = { date: "2026-12-15", window: "training", availableWindows: ["morning", "training", "evening"] } as const;
    const options = windowOptions({ ...advice, availableWindows: [...advice.availableWindows] }, at("16:30"));
    expect(options.map((o) => o.locked)).toEqual([false, false, true]);
    const early = windowOptions({ ...advice, availableWindows: [...advice.availableWindows] }, at("07:30"));
    expect(early.find((o) => o.window === "training")).toMatchObject({ current: true, locked: false });
  });

  it("bộ chọn chỉ hiện khi lời khuyên là của hôm nay", () => {
    expect(showsWindowSwitch({ date: "2026-12-15" }, "2026-12-15")).toBe(true);
    expect(showsWindowSwitch({ date: "2026-12-14" }, "2026-12-15")).toBe(false);
  });
});

describe("tham số ?khung=", () => {
  it("sang, chieu, toi ánh xạ sang morning, training, evening", () => {
    expect(parseKhungParam("sang")).toEqual({ kind: "ok", window: "morning" });
    expect(parseKhungParam("chieu")).toEqual({ kind: "ok", window: "training" });
    expect(parseKhungParam("toi")).toEqual({ kind: "ok", window: "evening" });
  });

  it("thiếu là none; giá trị lạ, khoá kế thừa hoặc lặp tham số là invalid", () => {
    expect(parseKhungParam(undefined)).toEqual({ kind: "none" });
    expect(parseKhungParam("dem")).toEqual({ kind: "invalid" });
    expect(parseKhungParam("toString")).toEqual({ kind: "invalid" });
    expect(parseKhungParam(["sang", "toi"])).toEqual({ kind: "invalid" });
  });

  it("liên kết giữ ?ngay= và kich-ban", () => {
    expect(windowHref("training")).toBe("/?khung=chieu");
    expect(windowHref("morning", { "kich-ban": "ready" })).toBe("/?kich-ban=ready&khung=sang");
  });
});

describe("tiêu đề thẻ", () => {
  const today = "2026-12-15";
  it("hôm nay theo khung", () => {
    expect(adviceHeading({ date: today, window: "morning" }, today, today).title).toBe("Khuyến nghị sáng nay");
    expect(adviceHeading({ date: today, window: "training" }, today, today).title).toBe("Khuyến nghị chiều nay");
    expect(adviceHeading({ date: today, window: "evening" }, today, today).title).toBe("Tổng kết hôm nay");
  });

  it("06:00 hiện Tổng kết ngày 14/12/2026 kèm giờ mở khung sáng", () => {
    expect(adviceHeading({ date: "2026-12-14", window: "evening" }, today, today)).toEqual({
      title: "Tổng kết ngày 14/12/2026",
      caption: "Khuyến nghị sáng nay mở lúc 07:00",
    });
  });

  it("ngày đã qua: Tổng kết ngày dd/mm/yyyy, không dòng phụ", () => {
    expect(adviceHeading({ date: "2026-12-11", window: "evening" }, "2026-12-11", today)).toEqual({
      title: "Tổng kết ngày 11/12/2026",
      caption: null,
    });
  });
});

describe("kê bài", () => {
  it("tiêu đề ghép tên môn với thời lượng; hai đầu bằng nhau thì một số", () => {
    expect(prescriptionTitle(prescription)).toBe("Chạy bộ 45–60 phút");
    expect(prescriptionTitle({ label: "Giãn cơ", durationMin: { min: 10, max: 10 } })).toBe("Giãn cơ 10 phút");
  });

  it("mode hr hiện vùng và nhịp/phút", () => {
    expect(formatIntensity(prescription.intensity).visible).toBe("Vùng 4 · 151–169 nhịp/phút");
  });

  it("mode rpe hiện Gắng sức 3–4/10, không có chữ nhịp", () => {
    const text = formatIntensity({ mode: "rpe", zone: 2, rpe: { min: 3, max: 4 }, talkTest: false });
    expect(text.visible).toBe("Gắng sức 3–4/10");
    expect(`${text.visible} ${text.spoken}`).not.toMatch(/nhịp/);
  });

  it("rpe có talkTest thêm câu nói chuyện được", () => {
    expect(formatIntensity({ mode: "rpe", zone: 1, rpe: { min: 2, max: 3 }, talkTest: true }).visible).toBe(
      "Gắng sức 2–3/10 · vẫn nói chuyện được thành câu",
    );
  });

  it("Strain mục tiêu khoảng, chỉ trần, trần bằng sàn và không có (dưới 18 tuổi)", () => {
    expect(formatTargetStrain({ min: 12.7, max: 15.7 })).toMatchObject({ label: "Strain mục tiêu", value: "12,7–15,7" });
    expect(formatTargetStrain({ min: null, max: 8 })).toMatchObject({ label: "Strain tối đa", value: "8,0" });
    expect(formatTargetStrain({ min: 12, max: 12 })).toMatchObject({ label: "Strain mục tiêu", value: "≤ 12" });
    expect(formatTargetStrain({ min: 10.5, max: 10.5 })?.value).toBe("≤ 10,5");
    expect(formatTargetStrain(null)).toBeNull();
  });

  it("khung chiều đổi nhãn thành Strain mục tiêu cả ngày", () => {
    expect(formatTargetStrain({ min: 12.7, max: 15.7 }, "training")?.label).toBe("Strain mục tiêu cả ngày");
  });

  it("bỏ dòng kê bài trùng khối kê bài; giữ lời dặn khi đã đạt mục tiêu", () => {
    const section = { kind: "training" as const, lines: ["Chạy bộ 45–60 phút vùng 4 (151–169 nhịp/phút)", "Còn thiếu 284 phút"] };
    expect(visibleSectionLines(section, { window: "morning", prescription })).toEqual(["Còn thiếu 284 phút"]);
    expect(visibleSectionLines({ kind: "training", lines: [section.lines[0]!] }, { window: "training", prescription })).toEqual([]);
    const stretch = { ...prescription, label: "Giãn cơ" };
    const reached = { kind: "training" as const, lines: ["Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút"] };
    expect(visibleSectionLines(reached, { window: "training", prescription: stretch })).toEqual(reached.lines);
    expect(visibleSectionLines({ kind: "sleep", lines: ["Đi ngủ lúc 22:18"] }, { window: "morning", prescription })).toEqual([
      "Đi ngủ lúc 22:18",
    ]);
  });
});

describe("Strain đã đạt", () => {
  it("chưa đạt: thanh và khung mục tiêu theo thang 21", () => {
    const progress = strainProgress(2.9, { min: 12.7, max: 15.7 });
    expect(progress.reached).toBe(false);
    expect(progress.valuePct).toBeCloseTo((2.9 / 21) * 100);
    expect(progress.target?.text).toBe("12,7–15,7");
    expect(progress.ariaLabel).toBe("Strain đã đạt 2,9 trên thang 21, mục tiêu từ 12,7 đến 15,7, chưa đạt");
  });

  it("đã đạt khi ≥ sàn; chỉ có trần thì so với trần; không mục tiêu thì không nói đạt", () => {
    expect(strainProgress(11.5, { min: 9.3, max: 12.3 }).reached).toBe(true);
    expect(strainProgress(8, { min: null, max: 8 }).reached).toBe(true);
    expect(strainProgress(30, null)).toMatchObject({ reached: false, valuePct: 100, target: null });
  });
});

describe("dải an toàn và chân thẻ", () => {
  it("tiêu đề theo thứ tự bảng, bỏ trùng", () => {
    expect(
      safetyTitle([{ code: "hr_medication" }, { code: "injury_knee" }, { code: "condition_cardio" }, { code: "injury_knee" }]),
    ).toBe("Đã điều chỉnh theo hồ sơ: đầu gối, thuốc ảnh hưởng nhịp tim, tim mạch, huyết áp");
    expect(safetyTitle([])).toBeNull();
  });

  it("nguồn và giờ dựng; ngày khác hôm nay thì có ngày", () => {
    expect(sourceLabel({ source: "rules", generatedAt: "2026-12-15T07:32:00+07:00" }, "2026-12-15")).toBe("Viết theo luật · 07:32");
    expect(sourceLabel({ source: "llm", generatedAt: "2026-12-14T23:40:00+07:00" }, "2026-12-15")).toBe(
      "Viết bởi AI · 14/12 23:40",
    );
    expect(sourceLabel({ source: "llm", generatedAt: "2026-12-15T08:32:00+07:00" }, "2026-12-15", true)).toBe("Luật và AI · 08:32");
  });
});

describe("bản lùi Chưa có dữ liệu đêm qua", () => {
  const advice: Pick<DayAdvice, "date" | "window"> = { date: "2026-12-15", window: "morning" };
  it("khung sáng hôm nay, Hồi phục null vì thiếu giấc ngủ chính", () => {
    const notice = fallbackNotice(advice, { value: null, flags: ["no_main_sleep", "missing_hrv"] }, "2026-12-13T12:34:00Z", "2026-12-15");
    expect(notice?.title).toBe("Chưa có dữ liệu đêm qua");
    expect(notice?.description).toContain("Lần đồng bộ gần nhất 13/12 lúc 19:34.");
  });

  it("chỉ thiếu HRV thì tiêu đề Đêm qua thiếu HRV", () => {
    expect(fallbackNotice(advice, { value: null, flags: ["missing_hrv"] }, null, "2026-12-15")?.title).toBe("Đêm qua thiếu HRV");
  });

  it("có Hồi phục, khung khác hoặc ngày khác thì không có bản lùi", () => {
    expect(fallbackNotice(advice, { value: 85, flags: [] }, null, "2026-12-15")).toBeNull();
    expect(fallbackNotice({ ...advice, window: "training" }, { value: null, flags: ["no_main_sleep"] }, null, "2026-12-15")).toBeNull();
    expect(fallbackNotice(advice, { value: null, flags: ["no_main_sleep"] }, null, "2026-12-16")).toBeNull();
    expect(fallbackNotice(advice, { value: null, flags: [] }, null, "2026-12-15")).toBeNull();
  });
});

describe("tổng kết ngày", () => {
  it("chữ đọc của chip số", () => {
    expect(spokenFigure({ label: "Ngủ đêm qua", display: "7g13p" })).toBe("Ngủ đêm qua 7 giờ 13 phút.");
    expect(spokenFigure({ label: "Hồi phục", display: "85%" })).toBe("Hồi phục 85 phần trăm.");
    expect(spokenFigure({ label: "Strain mục tiêu", display: "12,7–15,7" })).toBe("Strain mục tiêu 12,7 đến 15,7.");
  });

  it("ô Strain và phút cường độ tuần", () => {
    expect(eveningStrainCaption({ value: 5.8, target: { min: 9.7, max: 12.7 } })).toBe("mục tiêu 9,7–12,7 · chưa đạt");
    expect(eveningStrainCaption({ value: 13.9, target: { min: 9.7, max: 12.7 } })).toBe("mục tiêu 9,7–12,7 · đã đạt");
    expect(eveningStrainCaption({ value: null, target: null })).toBeNull();
    expect(intensityWeekCaption({ weekStart: "2026-12-14", goalMin: 300, doneMin: 16, remainingMin: 284 })).toBe("còn 284 phút");
    expect(intensityWeekCaption({ weekStart: "2026-12-14", goalMin: 300, doneMin: 320, remainingMin: 0 })).toBe(
      "đã đạt mục tiêu tuần",
    );
    expect(intensityWeekCaption(null)).toBe("Chưa đủ số ngày để tính");
  });

  it("nhật ký: hôm nay và đêm qua mời ghi, ngày đã qua chỉ một dòng", () => {
    expect(summaryDayOf("2026-12-15", "2026-12-15", "2026-12-15")).toBe("today");
    expect(summaryDayOf("2026-12-14", "2026-12-15", "2026-12-15")).toBe("last-night");
    expect(summaryDayOf("2026-12-11", "2026-12-11", "2026-12-15")).toBe("past");
    expect(journalNotice("missing", "today")).toMatchObject({ kind: "prompt", title: "Chưa ghi nhật ký hôm nay" });
    expect(journalNotice("missing", "last-night")).toMatchObject({ kind: "prompt", title: "Chưa ghi nhật ký hôm qua" });
    expect(journalNotice("missing", "past")).toMatchObject({ kind: "line", text: "Chưa ghi nhật ký ngày này." });
    expect(journalNotice("filled", "today")).toMatchObject({ kind: "line", text: "Đã ghi nhật ký hôm nay." });
  });
});

describe("vùng tim trong thẻ khuyến nghị", () => {
  const training = { kind: "training" as const, title: "Hoạt động", lines: ["Đi bộ 60–75 phút vùng 2 (119–138 nhịp/phút)"], reason: { text: "x", figures: [] } };
  const morning = { window: "morning" as const, date: "2026-12-12", sections: [training] };
  const maintain = {
    goal: "maintain" as const,
    targetPct: { easy: 75, tempo: 20, hard: 5 },
    actualPct: { easy: 67, tempo: 21, hard: 12 },
    focusZone: 2 as const,
    reason: "base_deficit" as const,
  };

  it("bản sáng của ngày đang xem có dòng mục tiêu (số thật 12/12/2026)", () => {
    expect(morningZoneLine(morning, maintain, "2026-12-12", false)).toBe(
      "Mục tiêu Duy trì: vùng 1–2 tuần này 67%, cần 75%; hôm nay ưu tiên vùng 2",
    );
  });

  it("dải vàng giữ vùng 2; Biohacking thiếu cường độ cao gợi ý 4 × 4 phút vùng 5", () => {
    expect(morningZoneLine(morning, { ...maintain, reason: "yellow" }, "2026-12-12", false)).toBe(
      "Mục tiêu Duy trì: hồi phục vừa nên giữ vùng 2, để buổi nặng cho ngày xanh",
    );
    const biohack = {
      goal: "biohack" as const,
      targetPct: { easy: 80, tempo: 5, hard: 15 },
      actualPct: { easy: 90, tempo: 6, hard: 4 },
      focusZone: 5 as const,
      reason: "hard_deficit" as const,
    };
    expect(morningZoneLine(morning, biohack, "2026-12-12", false)).toBe(
      "Mục tiêu Biohacking: vùng 4–5 tuần này 4%, cần 15%; hôm nay ưu tiên 4 × 4 phút vùng 5",
    );
  });

  it("lý do mới: Biohacking chưa có buổi VO2max, Tăng cường tải giảm", () => {
    const checklist = {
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
    const biohack = { ...maintain, goal: "biohack" as const, targetPct: { easy: 80, tempo: 5, hard: 15 } };
    expect(morningZoneLine(morning, { ...biohack, focusZone: 5, reason: "vo2max_due" }, "2026-12-12", false, checklist)).toBe(
      "Mục tiêu Biohacking: tuần này chưa có buổi VO2max; hôm nay 4 × 4 phút vùng 5",
    );
    expect(morningZoneLine(morning, biohack, "2026-12-12", false, checklist)).toBe(
      "Mục tiêu Biohacking: vùng 2 tuần này 54/180 phút, buổi vùng 2 dài 0/3; hôm nay ưu tiên vùng 2",
    );
    expect(morningZoneLine(morning, { ...biohack, reason: "balanced" }, "2026-12-12", false, checklist)).toBe(
      "Mục tiêu Biohacking: đã đủ liều vùng 2 và VO2max tuần này, giữ buổi vùng 2 duy trì",
    );
    expect(morningZoneLine(morning, { ...maintain, goal: "improve", reason: "build_load" }, "2026-12-12", false)).toBe(
      "Mục tiêu Tăng cường: tải tập đang giảm, buổi vùng 2 dài hơn để kéo tải lên",
    );
    const already = {
      ...morning,
      sections: [{ ...training, lines: [...training.lines, "Mục tiêu Biohacking: tuần này chưa có buổi VO2max; hôm nay 4 × 4 phút vùng 5"] }],
    };
    expect(morningZoneLine(already, { ...biohack, focusZone: 5, reason: "vo2max_due" }, "2026-12-12", false, checklist)).toBeNull();
  });

  it("không có dòng khi: thiếu zoneGuidance, lý do an toàn, bản lùi, khung khác, ngày khác, đã có sẵn", () => {
    expect(morningZoneLine(morning, undefined, "2026-12-12", false)).toBeNull();
    expect(morningZoneLine(morning, null, "2026-12-12", false)).toBeNull();
    expect(morningZoneLine(morning, { ...maintain, focusZone: 1, reason: "recovery" }, "2026-12-12", false)).toBeNull();
    expect(morningZoneLine(morning, { ...maintain, reason: "load_high" }, "2026-12-12", false)).toBeNull();
    expect(morningZoneLine(morning, maintain, "2026-12-12", true)).toBeNull();
    expect(morningZoneLine({ ...morning, window: "training" }, maintain, "2026-12-12", false)).toBeNull();
    expect(morningZoneLine(morning, maintain, "2026-12-13", false)).toBeNull();
    const already = { ...morning, sections: [{ ...training, lines: [...training.lines, "Mục tiêu Duy trì: đã có"] }] };
    expect(morningZoneLine(already, maintain, "2026-12-12", false)).toBeNull();
  });

  it("phút vùng 2+ của một buổi; buổi không có số vùng thì không thêm chữ", () => {
    const boxing = { label: "Boxing", sport: "boxing", startTime: "18:24", durationMin: 67, strain: 12.6 };
    expect(activityZoneCaption({ ...boxing, hrZones: { z1: 8, z2: 21, z3: 17, z4: 14, z5: 7 } })).toBe("59p vùng 2+");
    expect(activityZoneCaption({ ...boxing, hrZones: null })).toBeNull();
    expect(activityZoneCaption(boxing)).toBeNull();
  });
});
