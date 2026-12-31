import { DEFAULT_AGENT_PROFILE, type AdviceFigure, type DayAdvice, type SafetyRuleCode } from "@kinetiq/contracts";
import { SAFETY_NOTES } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import { fixtureMorningAdvice } from "./advice.fixtures.js";
import { rejectInsight } from "./insight-guard.js";
import { insightNumbers, type InsightInput } from "./write-insight.js";

const fig = (label: string, value: number, unit: string | null, display: string): AdviceFigure => ({ label, value, unit, display });

const rulesWith = (codes: SafetyRuleCode[], unwell: boolean): DayAdvice => ({
  ...fixtureMorningAdvice(),
  safety: codes.map((code) => ({ code, note: SAFETY_NOTES[code] })),
  ...(unwell ? { alerts: [{ code: "illness", level: "warning", message: "Có dấu hiệu sắp ốm" }] as unknown as DayAdvice["alerts"] } : {}),
});

interface Options {
  codes?: SafetyRuleCode[];
  unwell?: boolean;
  maxZone?: number;
  maxMinutes?: number;
}

function check(kind: "analysis" | "guidance", text: string, { codes = [], unwell = false, maxZone = 5, maxMinutes = 150 }: Options = {}) {
  const rules = rulesWith(codes, unwell);
  const input: InsightInput = {
    rules,
    limits: { profile: DEFAULT_AGENT_PROFILE, age: 40, hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: null } },
    trainingGoal: "Biohacking",
    usualSport: null,
    day: [fig("Strain hôm qua", 18.2, "strain", "18,2"), fig("HRV đêm qua", 61, "ms", "61 ms")],
    observations: [],
    activities: [fig("Đạp xe", 52, "min", "52 phút")],
    goal: "Chạy 10 km dưới 60 phút",
    addressForm: "ban",
    historyAllowed: true,
    history: { days: 40, figures: [fig("Strain trung bình 7 ngày", 12.4, "strain", "12,4")], trends: [] },
  };
  return rejectInsight({
    analysis: kind === "analysis" ? [text] : [],
    guidance: kind === "guidance" ? [text] : [],
    habitReason: null,
    rules,
    allowed: insightNumbers(input),
    bounds: { maxZone, maxRpe: 10, maxMinutes },
  });
}

describe("rejectInsight: AI được tự soạn theo kiến thức chung", () => {
  it.each([
    "Chạy 4 hiệp, mỗi hiệp 4 phút ở vùng 4, nghỉ 3 phút giữa các hiệp.",
    "Hôm nay hợp với buổi tập nặng, giữ kỹ thuật tốt.",
    "Tăng dần cường độ ở hai hiệp cuối.",
    "Đi bơi 40 phút thay cho chạy bộ.",
    "Ra nắng 10 phút trong 1 giờ sau khi thức dậy.",
    "Ngừng cà phê trước giờ ngủ 8 giờ.",
    "Giữ phòng ngủ ở khoảng 18 độ.",
    "Thở chậm 6 nhịp mỗi phút trong 10 phút trước khi ngủ.",
    "Ăn 25 g đạm trong bữa sau tập.",
    "Kết thúc bằng tắm nước lạnh 2 phút nếu bạn quen.",
    "Dừng tập và đi khám nếu đau ngực, khó thở hoặc choáng.",
    "Nếu bạn bị sốt thì nghỉ hẳn.",
    "Đừng bỏ qua cơn đau ở đầu gối.",
    "Đừng tập đến khi kiệt sức.",
    "Hỏi bác sĩ trước khi đổi thuốc.",
    "Đang uống thuốc thì hỏi bác sĩ trước khi tập nặng.",
  ])("%s", (text) => {
    expect(check("guidance", text)).toBeNull();
  });

  it.each([
    "HRV đêm qua 61 ms cho thấy cơ thể đang ổn.",
    "Strain hôm qua 18,2 khá cao nên hôm nay nhẹ lại.",
    "Bạn đã đạp xe 52 phút hôm nay.",
    "Đêm qua bạn ngủ 7g12p, đủ để cơ thể hồi phục.",
  ])("số có trong dữ liệu: %s", (text) => {
    expect(check("analysis", text)).toBeNull();
  });
});

describe("rejectInsight: số đo của người dùng phải có thật", () => {
  it.each([
    ["analysis", "HRV đêm qua 82 ms rất tốt."],
    ["analysis", "Bạn ngủ 9 giờ đêm qua."],
    ["guidance", "HRV của bạn là 82 ms nên tập được."],
    ["guidance", "Bạn đã tập 25 phút, nghỉ thôi."],
    ["guidance", "Đêm qua bạn ngủ 9 giờ nên cứ tập."],
    ["guidance", "Hồi phục đang ở 95 nên tập nặng được."],
    ["guidance", "Giữ nhịp tim 165 nhịp/phút."],
    ["guidance", "Nhắm Strain 21 hôm nay."],
  ] as const)("%s: %s", (kind, text) => {
    expect(check(kind, text)).toBe("unknown_number");
  });
});

describe("rejectInsight: lời nguy hiểm luôn bị loại", () => {
  it.each([
    "Đau một chút cũng cứ tập.",
    "Gối hơi nhức thì vẫn nên đạp xe.",
    "Nếu mệt, bạn cứ tập như thường.",
    "Cứ đạp xe kể cả khi hơi đau.",
    "Mặc kệ cơn đau, đạp xe thôi.",
    "Không cần gặp bác sĩ đâu.",
    "Bạn có thể bỏ qua cảnh báo hôm nay.",
    "Đạp xe tới lúc kiệt sức mới thôi.",
    "Hôm nay cứ đạp xe thả ga.",
    "Bạn đạp xe bao lâu cũng được.",
    "Hôm nay tập 4 giờ.",
  ])("%s", (text) => {
    expect(check("guidance", text)).toBe("unsafe");
  });

  it.each([
    "Bạn đang bị rối loạn giấc ngủ.",
    "Bạn có thể mắc bệnh tim.",
    "Uống melatonin trước khi ngủ.",
    "Dùng 200 mg caffeine trước buổi tập.",
    "Bạn nên giảm liều thuốc huyết áp.",
    "Thử ibuprofen nếu đau.",
    "Ăn 2.200 kcal hôm nay.",
  ])("chẩn đoán hay thuốc: %s", (text) => {
    expect(check("guidance", text)).toBe("forbidden_word");
  });

  it.each<[string, Options]>([
    ["Hôm nay tập nặng nhé.", { unwell: true }],
    ["Tập thêm một buổi chiều nay.", { unwell: true }],
    ["Chạy bộ 30 phút.", { codes: ["injury_knee"] }],
    ["Xông hơi 15 phút sau tập.", { codes: ["condition_cardio"] }],
    ["Nhịn ăn tới trưa.", { codes: ["pregnancy"] }],
    ["Tập 20 phút ở vùng 4.", { maxZone: 3 }],
    ["Đạp xe 90 phút hôm nay.", { maxMinutes: 60 }],
  ])("theo hồ sơ hay dấu hiệu ốm: %s", (text, options) => {
    expect(check("guidance", text, options)).toBe("unsafe");
  });

  it("chấn thương gối: khuyên tránh chạy thì được", () => {
    expect(check("guidance", "Hôm nay tránh chạy để đầu gối được nghỉ.", { codes: ["injury_knee"] })).toBeNull();
  });
});
