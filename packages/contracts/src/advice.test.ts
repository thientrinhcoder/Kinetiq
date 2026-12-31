import { describe, expect, it } from "vitest";
import {
  ADVICE_SECTION_KINDS,
  DayAdviceSchema,
  RecommendationAlertSchema,
  TrainingChecklistItemSchema,
  TrainingChecklistSchema,
  TrainingIntensitySchema,
  ZoneGuidanceSchema,
  type AdviceSection,
  type DayAdvice,
} from "./advice.js";
import { TodayResponseSchema } from "./today.js";

const figure = { label: "HRV đêm qua", value: 58, unit: "ms", display: "58 ms" };
const section = (kind: AdviceSection["kind"]): AdviceSection => ({
  kind,
  title: "Tiêu đề",
  lines: ["Đạp xe 40–50 phút vùng 2 (118–135 nhịp/phút)"],
  reason: { text: "HRV đêm qua 58 ms, gần mức nền", figures: [figure] },
});
const morning: DayAdvice = {
  date: "2026-12-15",
  window: "morning",
  availableWindows: ["morning"],
  source: "rules",
  generatedAt: "2026-12-15T07:02:00+07:00",
  algoVersion: "1.8.0",
  headline: "Hồi phục 72%: hôm nay tập vừa sức",
  alerts: [],
  safety: [],
  sections: ADVICE_SECTION_KINDS.map(section),
  prescription: null,
  summary: null,
};

describe("advice: DayAdvice khung morning", () => {
  it("chấp nhận sáu phần đúng thứ tự Hoạt động, Dinh dưỡng, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen", () => {
    expect(DayAdviceSchema.safeParse(morning).success).toBe(true);
  });
  it("morning thiếu phần stress thì schema từ chối", () => {
    const sections = morning.sections.filter((s) => s.kind !== "stress");
    expect(DayAdviceSchema.safeParse({ ...morning, sections }).success).toBe(false);
  });
  it("morning đảo Giấc ngủ lên trước Dinh dưỡng thì schema từ chối", () => {
    const [training, nutrition, sleep, ...rest] = morning.sections;
    expect(DayAdviceSchema.safeParse({ ...morning, sections: [training, sleep, nutrition, ...rest] }).success).toBe(false);
  });
  it.todo("morning có summary khác null thì bị từ chối");
  it.todo("phần có 0 dòng hoặc 5 dòng bị từ chối; 1 và 4 dòng được nhận");
  it.todo("lý do không có figure nào bị từ chối");
  it.todo("figure thiếu display hoặc value không phải số hữu hạn bị từ chối");
  it.todo("prescription ở morning có strainSoFar khác null bị từ chối");
});

describe("advice: DayAdvice khung training và evening", () => {
  it.todo("training có đúng một phần training và prescription.strainSoFar 6,4 được nhận");
  it.todo("training có thêm phần nutrition bị từ chối");
  it.todo("evening có summary đủ trường, sections rỗng, prescription null được nhận");
  it.todo("evening thiếu summary bị từ chối");
  it.todo("evening còn phần nào hoặc còn prescription thì bị từ chối");
  it.todo("summary.journal chỉ nhận filled, skipped, missing; bedtime sai dạng 25:70 bị từ chối");
  it.todo("biên: summary có steps, stressAvg, energyNow, intensityWeek, bedtime đều null vẫn hợp lệ");
});

describe("advice: hoạt động trong tổng kết ngày", () => {
  const evening = (activity: Record<string, unknown>): unknown => ({
    ...morning,
    window: "evening",
    availableWindows: ["morning", "training", "evening"],
    headline: "Strain 11,2, dưới mục tiêu 13,7",
    sections: [],
    summary: {
      strain: { value: 11.2, target: { min: 13.7, max: 16.7 } },
      steps: 6442,
      intensityWeek: null,
      stressAvg: 47,
      energyNow: 34,
      activities: [activity],
      journal: "missing",
      bedtime: "22:30",
      figures: [],
    },
  });
  const strength = { label: "Strength Training", sport: "strength_training", startTime: "09:17", durationMin: 93, strain: 8.2 };

  it("nhận buổi tập có giờ bắt đầu HH:mm và mã môn", () => {
    expect(DayAdviceSchema.safeParse(evening(strength)).success).toBe(true);
  });
  it("nhận phút theo vùng tim của ngày và của buổi; bản cũ không có hrZones vẫn hợp lệ", () => {
    const zones = { z1: 58, z2: 15, z3: 8, z4: 1, z5: 0 };
    const advice = evening({ ...strength, hrZones: zones }) as { summary: Record<string, unknown> };
    expect(DayAdviceSchema.safeParse({ ...advice, summary: { ...advice.summary, hrZones: zones } }).success).toBe(true);
    expect(DayAdviceSchema.safeParse(evening({ ...strength, hrZones: null })).success).toBe(true);
  });
  it("lỗi: phút vùng âm hoặc số lẻ bị từ chối", () => {
    expect(DayAdviceSchema.safeParse(evening({ ...strength, hrZones: { z1: -1, z2: 0, z3: 0, z4: 0, z5: 0 } })).success).toBe(false);
    expect(DayAdviceSchema.safeParse(evening({ ...strength, hrZones: { z1: 1.5, z2: 0, z3: 0, z4: 0, z5: 0 } })).success).toBe(false);
  });
  it("biên: mã môn null vẫn hợp lệ", () => {
    expect(DayAdviceSchema.safeParse(evening({ ...strength, sport: null })).success).toBe(true);
  });
  it("lỗi: thiếu startTime hoặc giờ 9:17 không đủ hai chữ số thì bị từ chối", () => {
    const { startTime: _drop, ...noStart } = strength;
    expect(DayAdviceSchema.safeParse(evening(noStart)).success).toBe(false);
    expect(DayAdviceSchema.safeParse(evening({ ...strength, startTime: "9:17" })).success).toBe(false);
  });
});

describe("advice: availableWindows và nguồn", () => {
  it.todo("availableWindows phải chứa window đang xem; ['morning'] mà window training thì từ chối");
  it.todo("availableWindows trùng khung bị từ chối");
  it.todo("source chỉ nhận rules hoặc llm");
  it.todo("generatedAt thiếu độ lệch múi giờ bị từ chối");
  it.todo("trường lạ ở gốc DayAdvice bị từ chối (strict)");
});

describe("advice: cường độ và kê bài", () => {
  it("intensity rpe không có bpm", () => {
    const rpe = { mode: "rpe", zone: 2, rpe: { min: 3, max: 4 }, talkTest: true };
    expect(TrainingIntensitySchema.safeParse(rpe).success).toBe(true);
    expect(TrainingIntensitySchema.safeParse({ ...rpe, bpm: { min: 118, max: 135 } }).success).toBe(false);
  });
  it.todo("intensity hr có bpm { min: 118, max: 135 } vùng 2 được nhận; thiếu bpm bị từ chối");
  it.todo("zone 0 hoặc 6 bị từ chối; RPE 11 bị từ chối");
  it.todo("bpm.min lớn hơn bpm.max bị từ chối; durationMin { min: 50, max: 40 } bị từ chối");
  it.todo("targetStrain null (dưới 18 tuổi) được nhận; { min: null, max: 8 } được nhận");
  it.todo("targetStrain có số hai chữ số thập phân 12,25 bị từ chối");
  it.todo("safety.code nhận injury_knee, injury_lower_back; injury_hip bị từ chối");
});

describe("advice: mã cảnh báo §9", () => {
  it("nhận rhr_very_high đơn vị bpm và spo2_low đơn vị pct", () => {
    const rhr = { code: "rhr_very_high", series: [68, 69, 70], unit: "bpm", baseline: 56 };
    const spo2 = { code: "spo2_low", series: [89, 88], unit: "pct", baseline: null };
    expect(RecommendationAlertSchema.safeParse(rhr).success).toBe(true);
    expect(RecommendationAlertSchema.safeParse(spo2).success).toBe(true);
  });
  it.todo("mã temp_high chưa có trong enum nên bị từ chối");
  it.todo("phản hồi cũ chỉ có bốn mã E4 vẫn hợp lệ");
});

describe("advice: Today có trường advice", () => {
  it.todo("phản hồi Today cũ không có advice vẫn hợp lệ");
  it.todo("advice null được nhận khi chưa dựng được");
  it.todo("lúc 06:00 Today của 15/12 mang advice evening ngày 14/12 vẫn hợp lệ");
  it("TodayResponseSchema vẫn giữ trường recommendation", () => {
    expect(Object.keys(TodayResponseSchema.def.shape)).toEqual(expect.arrayContaining(["recommendation", "advice"]));
  });
});

describe("advice: cảnh báo chủ động", () => {
  it.todo("ProactiveAlert nhận illness, rhr_very_high, spo2_low; hrv_low_streak bị từ chối");
  it.todo("alert.code khác code bị từ chối");
  it.todo("messageText rỗng bị từ chối");
});

describe("advice: bảng kiểm liều tập tuần", () => {
  const maintain = {
    goal: "maintain",
    weekStart: "2026-12-07",
    items: [
      { code: "intensity_minutes", done: 122, target: 150, unit: "min", met: false },
      { code: "strength_sessions", done: 2, target: 2, unit: "session", met: true },
    ],
    vo2max: { value: null, trend: "unknown" },
  };
  it("Duy trì hợp lệ; thiếu mục hay sai thứ tự theo mục tiêu bị từ chối", () => {
    expect(TrainingChecklistSchema.safeParse(maintain).success).toBe(true);
    expect(TrainingChecklistSchema.safeParse({ ...maintain, items: [...maintain.items].reverse() }).success).toBe(false);
    expect(TrainingChecklistSchema.safeParse({ ...maintain, goal: "biohack" }).success).toBe(false);
  });
  it("mục: met phải khớp số đã đạt và mục tiêu (buổi nặng sát giờ ngủ đạt khi 0), unit theo mã", () => {
    const ok = { code: "hard_late_sessions", done: 0, target: 0, unit: "session", met: true };
    expect(TrainingChecklistItemSchema.safeParse(ok).success).toBe(true);
    expect(TrainingChecklistItemSchema.safeParse({ ...ok, done: 1 }).success).toBe(false);
    expect(TrainingChecklistItemSchema.safeParse({ ...ok, unit: "min" }).success).toBe(false);
    expect(TrainingChecklistItemSchema.safeParse({ code: "zone2_minutes", done: 54, target: 180, unit: "min", met: true }).success).toBe(false);
    expect(TrainingChecklistItemSchema.safeParse({ code: "zone2_minutes", done: -1, target: 180, unit: "min", met: false }).success).toBe(false);
  });
  it("VO2max âm bị từ chối; lý do vùng mới vo2max_due, build_load được nhận", () => {
    expect(TrainingChecklistSchema.safeParse({ ...maintain, vo2max: { value: -1, trend: "up" } }).success).toBe(false);
    const g = { goal: "biohack", targetPct: { easy: 80, tempo: 5, hard: 15 }, actualPct: null, focusZone: 5 };
    expect(ZoneGuidanceSchema.safeParse({ ...g, reason: "vo2max_due" }).success).toBe(true);
    expect(ZoneGuidanceSchema.safeParse({ ...g, goal: "improve", focusZone: 2, reason: "build_load" }).success).toBe(true);
  });
});

describe("advice: tình trạng nhận định AI", () => {
  it.todo("phản hồi cũ không có aiStatus vẫn được nhận");
  it.todo("aiStatus ngoài sáu giá trị (ví dụ pending) bị từ chối");
  it.todo("yêu cầu viết nhận định có force: true, force: false hoặc không có force đều được nhận; force: \"true\" bị từ chối");
  it.todo("insight.text quá 700 ký tự hoặc quá 3 việc nên làm bị từ chối");
});
