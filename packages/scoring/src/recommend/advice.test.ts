import { ADVICE_SECTION_KINDS, DEFAULT_AGENT_PROFILE, type DayAdvice, type TrainingChecklist } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { buildAdvice, eveningHeadline, fitLines, type BuildAdviceInput } from "./advice.js";
import { recommend } from "./recommend.js";
import type { RecommendInput } from "./types.js";

// Thứ Sáu 11/12/2026, tuần bắt đầu Thứ Hai 07/12; số gần với dữ liệu thật của admin.
const stats = { n: 28, stage: "full" as const, mu: 52, sigma: 2 };
const reading = (date: string, patch: Partial<RecommendInput["recentReadings"][number]> = {}) => ({
  date,
  hrvMs: 61,
  restingHrBpm: 52,
  respirationBrpm: 15,
  spo2SleepAvgPct: 95,
  ...patch,
});

function recInput(patch: Partial<RecommendInput> = {}): RecommendInput {
  return {
    date: "2026-12-11",
    recovery: { value: 78, zone: "green" },
    sleepScore: 84,
    hrvZ: 0.3,
    baselines: { lnHrv: { ...stats, mu: Math.log(61), sigma: 0.1 }, restingHr: stats, respiration: { ...stats, mu: 15, sigma: 0.5 } },
    recentReadings: [reading("2026-12-09"), reading("2026-12-10"), reading("2026-12-11")],
    illnessSigns: false,
    strainLast7Days: [8, 9, 10, 7, 8, 9, 10],
    load: { acwr: 1.05, band: "optimal" },
    target: { min: 11.9, max: 14.9, cap: null },
    sleepNeedMin: 450,
    sleepDebtMin: 25,
    sleepConsistency: 86,
    bedtime: "22:30",
    intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 204 },
    weightKg: 67.5,
    exerciseHoursToday: 1,
    topSport28d: "running",
    ...patch,
  };
}

function adviceInput(patch: Partial<BuildAdviceInput> = {}, rec: Partial<RecommendInput> = {}): BuildAdviceInput {
  const input = recInput(rec);
  return {
    date: input.date,
    today: input.date,
    window: "morning",
    availableWindows: ["morning"],
    generatedAt: "2026-12-11T07:02:00+07:00",
    algoVersion: "1.8.0",
    recommendation: recommend(input),
    input,
    asleepMin: 432,
    calibration: { daysCollected: 14, daysRequired: 14 },
    lastKnown: null,
    training: {
      hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: [100, 119, 138, 151, 169] },
      profile: DEFAULT_AGENT_PROFILE,
      age: 40,
      strainSoFar: null,
    },
    habits: [],
    journalFilledDays: 0,
    tileBaselines: { hrvMs: 55.4, restingHrBpm: 52.3 },
    evening: null,
    ...patch,
  };
}

const allText = (a: DayAdvice): string =>
  [
    a.headline,
    ...a.sections.flatMap((s) => [...s.lines, s.reason.text]),
    ...(a.summary ? [a.summary.figures.map((f) => f.display).join(" ")] : []),
  ].join("\n");

describe("buildAdvice: khung morning", () => {
  it("đủ sáu phần đúng thứ tự, mỗi phần có ít nhất một figure", () => {
    const a = buildAdvice(adviceInput());
    expect(a.sections.map((s) => s.kind)).toEqual([...ADVICE_SECTION_KINDS]);
    for (const s of a.sections) expect(s.reason.figures.length).toBeGreaterThan(0);
    expect(a.source).toBe("rules");
    expect(a.summary).toBeNull();
  });

  it("figure.value của Hồi phục, nước, HRV lấy đúng từ facts và đầu vào", () => {
    const input = adviceInput();
    const a = buildAdvice(input);
    const values = a.sections.flatMap((s) => s.reason.figures.map((f) => f.value));
    expect(values).toContain(input.recommendation.facts.recoveryScore);
    expect(values).toContain(input.recommendation.facts.waterMl);
    expect(values).toContain(61);
  });

  it("reason.text không lặp số: số nằm ở figures", () => {
    const a = buildAdvice(adviceInput());
    for (const s of a.sections.filter((x) => x.kind !== "habits")) expect(s.reason.text).not.toMatch(/\d/);
  });

  it("prescription.label chỉ là tên môn, không thời lượng", () => {
    const a = buildAdvice(adviceInput());
    expect(a.prescription?.label).toBe("Chạy bộ");
    expect(a.prescription?.strainSoFar).toBeNull();
  });

  it("dinh dưỡng không có kcal, calo; thiếu cân nặng thì không có dòng nước", () => {
    const withWeight = buildAdvice(adviceInput());
    const noWeight = buildAdvice(adviceInput({}, { weightKg: null }));
    for (const a of [withWeight, noWeight]) expect(allText(a)).not.toMatch(/kcal|calo/i);
    expect(withWeight.sections[1]!.lines.some((l) => l.includes("ml nước"))).toBe(true);
    expect(noWeight.sections[1]!.lines.some((l) => l.includes("ml nước"))).toBe(false);
  });

  it("dải đỏ thay giờ ăn quanh buổi tập bằng bữa sáng đủ đạm", () => {
    const a = buildAdvice(adviceInput({}, { recovery: { value: 20, zone: "red" } }));
    expect(a.sections[1]!.lines).toContain("Ưu tiên bữa sáng đủ đạm, uống đủ nước");
    expect(a.sections[1]!.lines.join(" ")).not.toContain("trước buổi tập");
  });

  it("thai kỳ: dòng phút cường độ chỉ báo phần thiếu, không gợi ý buổi bù", () => {
    const base = adviceInput();
    const a = buildAdvice({ ...base, training: { ...base.training, profile: { ...DEFAULT_AGENT_PROFILE, pregnant: true } } });
    const line = a.sections[0]!.lines.find((l) => l.includes("phút cường độ"));
    expect(line).toBe("Còn thiếu 96 phút cường độ để đạt 300 phút tuần này");
    expect(a.safety.map((s) => s.code)).toContain("pregnancy");
  });

  it("dưới 18 tuổi: không nêu Strain mục tiêu bằng số ở headline, lines hay figures", () => {
    const base = adviceInput();
    const a = buildAdvice({ ...base, training: { ...base.training, age: 16 } });
    expect(a.prescription?.targetStrain).toBeNull();
    const labels = a.sections.flatMap((s) => s.reason.figures.map((f) => f.label));
    expect(labels).not.toContain("Strain mục tiêu");
    expect(allText(a)).not.toMatch(/Strain mục tiêu \d/);
  });

  it("nhiều quy tắc an toàn: phần tập luyện vẫn tối đa 4 dòng, dòng an toàn không bị bỏ", () => {
    const base = adviceInput();
    const profile = {
      ...DEFAULT_AGENT_PROFILE,
      conditions: ["hypertension" as const, "asthma" as const],
      injuries: [{ area: "knee" as const, note: null }],
    };
    const a = buildAdvice({ ...base, training: { ...base.training, profile } });
    const lines = a.sections[0]!.lines;
    expect(lines.length).toBeLessThanOrEqual(4);
    expect(lines.join(" ")).toContain("hỏi bác sĩ");
    expect(lines.join(" ")).toContain("Khởi động 10–15 phút");
    expect(lines.join(" ")).toContain("dừng nếu đau tăng");
  });

  it("SpO2 khi ngủ dưới 90% hai đêm: cảnh báo khuyên đi khám đứng đầu, headline nói kiểm tra với bác sĩ", () => {
    const a = buildAdvice(
      adviceInput({}, {
        recentReadings: [reading("2026-12-09"), reading("2026-12-10", { spo2SleepAvgPct: 89 }), reading("2026-12-11", { spo2SleepAvgPct: 88 })],
      }),
    );
    expect(a.alerts[0]?.code).toBe("spo2_low");
    expect(a.alerts[0]?.series).toEqual([89, 88]);
    expect(a.headline).toBe("Nên kiểm tra SpO2 với bác sĩ");
    expect(a.prescription?.targetStrain).toEqual({ min: null, max: 8 });
  });

  it("chưa có Hồi phục đêm qua mà có số gần nhất: bản lùi, chip ghi ngày, kê vùng 2 không Strain mục tiêu", () => {
    const a = buildAdvice(
      adviceInput({ lastKnown: { date: "2026-12-10", recovery: 93.2, hrvMs: 64 } }, { recovery: null, target: null }),
    );
    expect(a.headline).toBe("Tập vừa sức tới khi có số đêm qua");
    expect(a.prescription?.intensity.zone).toBe(2);
    expect(a.prescription?.targetStrain).toBeNull();
    expect(a.sections[0]!.reason.figures[0]).toMatchObject({ label: "Hồi phục 10/12", value: 93 });
  });

  it.todo("thói quen clear: tối đa 2 câu, xếp theo |Δ| chia ngưỡng, figures có Δ và số lần có");
  it.todo("không có thói quen clear: câu ghi nhật ký và chip số ngày đã ghi trong 90 ngày");
  it.todo("Căng thẳng hôm qua vượt ngưỡng: dòng thở chậm nằm ở phần Căng thẳng, không nằm ở phần Hồi phục");
  it.todo("tiểu đường: dòng mang đồ ăn có đường nhanh nằm ở phần Dinh dưỡng");
  it.todo("beta_blocker: prescription.intensity.mode là rpe, không có bpm");
  it.todo("lỗi: tuổi âm thì ném RangeError từ lớp lọc an toàn");
  it.todo("chip Nền HRV và Nền nhịp nghỉ lấy tileBaselines, một chữ số thập phân: 53,2 ms khớp chênh lệch của ô HRV");
  it.todo("tileBaselines null (chưa đủ 14 ngày): không có chip nền, lý do nói chưa có HRV");
  it.todo("thai kỳ cộng tăng huyết áp, mục tiêu gốc 13,7–16,7: chip Strain mục tiêu hiện ≤ 10,0, khớp prescription.targetStrain");
  it.todo("tim mạch, mục tiêu gốc 10,3–13,3: chip hiện 10,3–12,0 (cận dưới dưới trần thì giữ)");
});

describe("buildAdvice: khung training", () => {
  const training = (strainSoFar: number | null, patch: Partial<RecommendInput> = {}) => {
    const base = adviceInput({ window: "training", availableWindows: ["morning", "training"] }, patch);
    return buildAdvice({ ...base, training: { ...base.training, strainSoFar } });
  };

  it("chỉ một phần training, strainSoFar lấy từ Strain hiện tại của ngày", () => {
    const a = training(6.4);
    expect(a.sections.map((s) => s.kind)).toEqual(["training"]);
    expect(a.prescription?.strainSoFar).toBe(6.4);
    expect(a.headline).toBe("Còn 5,5 Strain nữa là tới mục tiêu");
  });

  it("biên: Strain đúng cận dưới mục tiêu là đã đạt, kê giãn cơ 10 phút", () => {
    const a = training(11.9);
    expect(a.headline).toBe("Đã đạt Strain mục tiêu");
    expect(a.sections[0]!.lines[0]).toBe("Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút");
    expect(a.prescription?.label).toBe("Giãn cơ");
  });

  it.todo("chưa có Strain hôm nay: strainSoFar null, headline nói tập theo kê bài sáng nay");
  it.todo("dưới 18 tuổi: không có chip Strain mục tiêu, không có chip Còn thiếu");
  it.todo("thai kỳ, Strain đã đạt 9: chip Strain mục tiêu ≤ 10,0, còn thiếu 1,0; đạt 10 thì đổi sang giãn cơ");
});

describe("buildAdvice: vùng tim theo mục tiêu thể lực", () => {
  const week = { weekStart: "2026-12-07", goalMin: 150, doneMin: 140, zones: { z1: 40, z2: 120, z3: 10, z4: 8, z5: 2 } };

  it("dải xanh: kê buổi vùng 3 tempo và thêm dòng vùng tim của mục tiêu", () => {
    const a = buildAdvice(adviceInput({}, { intensityWeek: week, trainingGoal: "maintain" }));
    const training = a.sections[0]!;
    expect(a.prescription?.intensity.zone).toBe(3);
    expect(training.lines[0]).toBe("Chạy bộ 30–45 phút vùng 3 (138–151 nhịp/phút), nhịp đều ở mức tempo");
    expect(training.lines).toContain("Mục tiêu Duy trì: vùng 3 tuần này 6%, cần 20%; hôm nay ưu tiên vùng 3");
  });

  it("dải đỏ: không có dòng vùng tim theo mục tiêu", () => {
    const a = buildAdvice(adviceInput({}, { intensityWeek: week, recovery: { value: 25, zone: "red" } }));
    expect(a.sections[0]!.lines.some((l) => l.startsWith("Mục tiêu"))).toBe(false);
  });
});

describe("buildAdvice: Biohacking theo bảng kiểm liều tập", () => {
  // Bảng kiểm tới Thứ Sáu 11/12 của tuần thật 07/12: chưa có buổi VO2max, vùng 2 30/180, sức mạnh 0/2.
  const checklist: TrainingChecklist = {
    goal: "biohack",
    weekStart: "2026-12-07",
    items: [
      { code: "zone2_minutes", done: 30, target: 180, unit: "min", met: false },
      { code: "zone2_long_sessions", done: 0, target: 3, unit: "session", met: false },
      { code: "vo2max_sessions", done: 0, target: 1, unit: "session", met: false },
      { code: "strength_sessions", done: 1, target: 2, unit: "session", met: false },
      { code: "hard_late_sessions", done: 0, target: 0, unit: "session", met: true },
    ],
    vo2max: { value: 53.1, trend: "up" },
  };
  const bio = { trainingGoal: "biohack" as const, checklist };

  it("chưa có buổi VO2max: kê 4 × 4 vùng 5, kết thúc trước giờ ngủ − 3 giờ, nhắc buổi sức mạnh còn thiếu (còn 3 ngày)", () => {
    const a = buildAdvice(adviceInput({}, bio));
    expect(a.prescription?.intensity.zone).toBe(5);
    expect(a.sections[0]!.lines).toEqual([
      "Chạy bộ 40–45 phút vùng 5 (169–188 nhịp/phút): khởi động 10 phút, 4 hiệp × 4 phút, nghỉ 3 phút vùng 1–2 giữa hiệp",
      "Kết thúc trước 19:30 để không ảnh hưởng giấc ngủ",
      "Mục tiêu Biohacking: tuần này chưa có buổi VO2max; hôm nay 4 × 4 phút vùng 5",
      "Tuần này còn thiếu 1 buổi sức mạnh",
    ]);
  });

  it("hôm qua có buổi nặng: vùng 2 liên tục 45–60 phút kèm câu tự kiểm, không có dòng giờ kết thúc", () => {
    const a = buildAdvice(adviceInput({}, { ...bio, hardSessionYesterday: true }));
    const lines = a.sections[0]!.lines;
    expect(lines[0]).toBe("Chạy bộ 45–60 phút vùng 2 (119–138 nhịp/phút) để xây nền hiếu khí");
    expect(lines).toContain("Mục tiêu Biohacking: vùng 2 tuần này 30/180 phút, buổi vùng 2 dài 0/3; hôm nay ưu tiên vùng 2");
    expect(lines).toContain("Nói chuyện được thành câu, thở bằng mũi");
    expect(lines.some((l) => l.startsWith("Kết thúc trước"))).toBe(false);
  });

  it("chưa có giờ nên đi ngủ: không có dòng giờ kết thúc; Thứ Ba (còn 6 ngày) không nhắc sức mạnh", () => {
    const a = buildAdvice(adviceInput({}, { ...bio, bedtime: null, date: "2026-12-08", recentReadings: [reading("2026-12-06"), reading("2026-12-07"), reading("2026-12-08")] }));
    const lines = a.sections[0]!.lines;
    expect(lines.some((l) => l.startsWith("Kết thúc trước"))).toBe(false);
    expect(lines.some((l) => l.includes("sức mạnh"))).toBe(false);
  });

  it("dải đỏ: an toàn trước, không kê 4 × 4 và không nhắc sức mạnh", () => {
    const a = buildAdvice(adviceInput({}, { ...bio, recovery: { value: 25, zone: "red" } }));
    expect(a.prescription?.intensity.zone).toBe(1);
    expect(a.sections[0]!.lines.some((l) => l.includes("sức mạnh") || l.startsWith("Kết thúc trước"))).toBe(false);
  });

  it("facts có bảng kiểm; Duy trì cũng nhắc buổi sức mạnh cuối tuần", () => {
    const rec = recommend(recInput(bio));
    expect(rec.facts.checklist).toEqual(checklist);
    const maintain: TrainingChecklist = {
      goal: "maintain",
      weekStart: "2026-12-07",
      items: [
        { code: "intensity_minutes", done: 204, target: 300, unit: "min", met: false },
        { code: "strength_sessions", done: 0, target: 2, unit: "session", met: false },
      ],
      vo2max: { value: null, trend: "unknown" },
    };
    const a = buildAdvice(adviceInput({}, { trainingGoal: "maintain", checklist: maintain }));
    expect(a.sections[0]!.lines).toContain("Tuần này còn thiếu 2 buổi sức mạnh");
  });
});

describe("buildAdvice: khung evening", () => {
  const evening = (patch: Partial<BuildAdviceInput> = {}) =>
    buildAdvice(
      adviceInput({
        window: "evening",
        availableWindows: ["morning", "training", "evening"],
        evening: {
          strain: 11.2,
          steps: 6442,
          stressAvg: 47.3,
          energyNow: 34,
          activities: [{ name: "Strength Training", sport: "strength_training", startTime: "09:17", durationMin: 93, strain: 8.2 }],
          journal: "missing",
        },
        ...patch,
      }),
    );

  it("tổng kết có bước, phút cường độ, Căng thẳng TB, nhật ký, giờ nên đi ngủ; không phần, không kê bài", () => {
    const a = evening();
    expect(a.sections).toEqual([]);
    expect(a.prescription).toBeNull();
    expect(a.summary).toMatchObject({ steps: 6442, stressAvg: 47, energyNow: 34, journal: "missing", bedtime: "22:30" });
    expect(a.summary?.intensityWeek?.remainingMin).toBe(96);
    expect(a.summary?.activities[0]).toMatchObject({ label: "Strength Training", sport: "strength_training", startTime: "09:17" });
    expect(a.headline).toBe("Strain 11,2, dưới mục tiêu 11,9");
  });

  it("ngày đã qua: không có giờ nên đi ngủ", () => {
    expect(evening({ today: "2026-12-12" }).summary?.bedtime).toBeNull();
  });

  it("headline theo vị trí Strain so với mục tiêu", () => {
    expect(eveningHeadline(13.9, { min: 13.7, max: 16.7 }, true)).toBe("Strain 13,9, đúng mục tiêu");
    expect(eveningHeadline(17.4, { min: 13.7, max: 16.7 }, true)).toBe("Strain 17,4, trên mục tiêu 16,7");
    expect(eveningHeadline(null, null, true)).toBe("Chưa có Strain hôm nay");
  });

  it("phút theo vùng tim của ngày và của từng buổi đi vào tổng kết; thiếu thì null", () => {
    const zones = { z1: 58, z2: 15, z3: 8, z4: 1, z5: 0 };
    const a = evening({
      evening: {
        strain: 11.2,
        steps: 6442,
        stressAvg: 47.3,
        energyNow: 34,
        activities: [
          { name: "Strength Training", sport: "strength_training", startTime: "09:17", durationMin: 93, strain: 8.2, hrZones: zones },
          { name: null, sport: "walking", startTime: "17:30", durationMin: 17, strain: null },
        ],
        hrZones: zones,
        journal: "missing",
      },
    });
    expect(a.summary?.hrZones).toEqual(zones);
    expect(a.summary?.activities.map((x) => x.hrZones)).toEqual([zones, null]);
    expect(evening().summary?.hrZones).toBeNull();
  });

  it.todo("tên buổi trống thì dùng tên môn tiếng Việt, môn lạ thì mã môn");
  it.todo("dưới 18 tuổi: summary.strain.target null, không có chip Strain mục tiêu");
  it.todo("thai kỳ cộng tim mạch, Strain 11: summary.strain.target là tối đa 10, headline nói trên mục tiêu 10,0, không thúc tập thêm");
  it.todo("tim mạch, Strain 11 với mục tiêu gốc 13,7–16,7: không có câu dưới mục tiêu 13,7");
});

describe("fitLines", () => {
  it("dòng bắt buộc vượt 4 thì gộp phần thừa vào dòng thứ tư; dòng tuỳ chọn chỉ thêm khi còn chỗ", () => {
    expect(fitLines(["a", "b", "c", "d", "e"], ["x"])).toEqual(["a", "b", "c", "d; e"]);
    expect(fitLines(["a", "b"], ["x", "y", "z"])).toEqual(["a", "b", "x", "y"]);
  });
});
