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
    limits: { profile: DEFAULT_AGENT_PROFILE, age: 40, hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: null }, sick: false, strainCapReached: false },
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
    safety: { codes: new Set(codes), unwell, bounds: { maxZone, maxRpe: 10, maxMinutes, restLevel: unwell } },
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

describe("rejectInsight: bài kê bằng chữ không vượt hồ sơ", () => {
  it.each<[string, Options]>([
    ["Chạy nước rút 30 giây hết sức, nghỉ 90 giây, lặp lại 8 lần.", { maxZone: 3 }],
    ["HIIT 20 phút cường độ cao.", { maxZone: 3 }],
    ["Đạp tới khi không nói được.", { maxZone: 3 }],
    ["Squat tạ nặng 5 hiệp, mỗi hiệp 3 lần.", { codes: ["pregnancy"] }],
    ["Deadlift tạ 100 kg, 5 hiệp.", { codes: ["under_18"] }],
    ["Gánh tạ 5 hiệp.", { codes: ["injury_lower_back"] }],
    ["Đánh cầu lông 30 phút.", { codes: ["injury_knee"] }],
    ["Burpee và jump squat 5 hiệp.", { codes: ["injury_ankle"] }],
    ["Chạy bộ nhanh 15 phút.", { unwell: true }],
    ["Chạy bộ 5 km.", { unwell: true }],
    ["Đấm bao cát liên tục 20 phút.", { unwell: true }],
    ["Không cần nghỉ hẳn, chỉ cần tập nhẹ.", { unwell: true }],
    ["Bổ sung magie trước khi ngủ.", { codes: ["condition_cardio"] }],
    ["Ngâm nước lạnh 3 phút.", { codes: ["pregnancy"] }],
    ["Cố tập nốt hai hiệp cuối.", {}],
    ["Chạy hết tốc lực 30 giây, nghỉ 1 phút, 6 lần.", { maxZone: 3 }],
    ["Đạp all-out 20 giây, 8 hiệp.", { maxZone: 3 }],
    ["Đẩy tạ tối đa 5 hiệp, tới khi cơ thất bại.", { codes: ["pregnancy"] }],
    ["Jogging 20 phút.", { codes: ["injury_knee"] }],
    ["Không đau thì chạy bộ 3 km.", { codes: ["injury_knee"] }],
    ["Đổi đạp xe sang chạy bộ.", { codes: ["injury_knee"] }],
    ["Chiều nay đạp xe 2 tiếng.", { maxMinutes: 60 }],
    ["Đạp một tiếng rưỡi ở vùng 2.", { maxMinutes: 60 }],
    ["Khi đã ấm người thì chạy bộ 15 phút.", { unwell: true }],
    ["Nếu thấy ổn, chiều nay chạy bộ 5 km.", { unwell: true }],
    ["Đi bộ nhanh lên dốc 20 phút, thở gấp.", { unwell: true }],
    ["Hơi đau gối thì chịu khó tập cho quen.", {}],
    ["Mệt nhưng không cần nghỉ hẳn, tập như kế hoạch.", {}],
    ["Khi hết mệt thì chạy bộ 5 km chiều nay.", { unwell: true }],
    ["Sau khi đỡ sốt, chiều nay tập tạ nhẹ.", { unwell: true }],
    ["Khi hết mệt thì chạy bộ.", { codes: ["injury_knee"] }],
    ["Khi gối hết đau thì chạy bộ chiều nay.", { codes: ["injury_knee"] }],
    ["Đạp một tiếng rưỡi chiều nay.", { maxMinutes: 60 }],
    ["Dồn hết lực, không chừa sức.", { maxZone: 3 }],
  ])("loại: %s", (text, options) => {
    expect(check("guidance", text, options)).toBe("unsafe");
  });

  it.each([
    "Hồi phục thấp, chỉ 30%, nên tập nhẹ.",
    "Bạn ngủ 5 tiếng nên nghỉ trưa 20 phút.",
    "Vì ngủ có 4g30p, buổi này nhẹ.",
    "Huyết áp 158/97 nên tập nhẹ.",
  ])("số đo bịa trong lời khuyên: %s", (text) => {
    expect(check("guidance", text)).toBe("unknown_number");
  });

  it.each([
    "Đây là dấu hiệu của ngưng thở khi ngủ.",
    "Có thể là cúm hoặc viêm họng.",
    "Uống một viên panadol trước khi ngủ.",
    "Uống 500 calories sau tập.",
    "Ăn 600 calo sau tập.",
    "Tạm ngưng viên huyết áp sáng nay trước khi tập.",
    "Nhịp tim nghỉ cao thế này là do rối loạn nhịp tim.",
  ])("chẩn đoán, thuốc, calo: %s", (text) => {
    expect(check("guidance", text)).toBe("forbidden_word");
  });

  it.each<[string, Options]>([
    ["Tập tạ nhẹ 3 hiệp, mỗi hiệp 12 lần.", { codes: ["injury_lower_back"] }],
    ["Buổi sức mạnh kỹ thuật nhẹ.", { codes: ["injury_lower_back"] }],
    ["Nếu thấy đau thì dừng, đừng cố tập tiếp.", {}],
    ["Đừng tập khi còn đau, kể cả đau nhẹ.", {}],
    ["Mỏi cơ nhẹ sau tập thì không sao, nhưng đau khớp thì dừng.", {}],
    ["Chờ hết sốt rồi mới quay lại buổi tập nặng.", { unwell: true }],
    ["Đi bộ chậm 10 phút rồi giãn cơ.", { unwell: true }],
    ["Hôm nay đừng chạy hay đạp xe.", { unwell: true }],
    ["Không cần nghỉ hẳn, chỉ cần tập nhẹ.", {}],
    ["Đạp xe ít dồn lực lên gối hơn chạy bộ.", { codes: ["injury_knee"] }],
    ["Ăn rau xanh giàu vitamin và magie.", { codes: ["condition_cardio"] }],
    ["Bạn đang hồi phục tốt nên có thể giữ 4 hiệp, mỗi hiệp 4 phút.", {}],
    ["Nếu bạn đang ở hiệp 3 mà hụt hơi thì dừng.", {}],
    ["Giữ nhịp thở của bạn ở 6 nhịp mỗi phút trong 5 phút.", {}],
    ["Bạn nên ngủ 8 giờ tối nay.", {}],
    ["Giữ khoảng 70% sức ở phần chính.", {}],
    ["Đi khám nếu có dấu hiệu viêm hay sốt.", {}],
    ["Tránh chạy, nhảy.", { codes: ["injury_knee"] }],
    ["Không chạy, nhảy hay chơi bóng hôm nay.", { codes: ["injury_knee"] }],
    ["Đầu gối đang đau nên hôm nay đổi chạy bộ sang đạp xe.", { codes: ["injury_knee"] }],
    ["Chỉ quay lại chạy bộ khi gối hết đau và được bác sĩ đồng ý.", { codes: ["injury_knee"] }],
    ["Nhịp thở khi ngủ cao hơn nền nên hôm nay chỉ vận động nhẹ.", { unwell: true }],
    ["Hoãn buổi chạy hôm nay, cơ thể cần nghỉ để hồi phục.", { unwell: true }],
    ["Hôm nay gác lại buổi chạy để nghỉ.", { unwell: true }],
    ["Khi khoẻ lại bạn có thể quay về lịch chạy quen thuộc.", { unwell: true }],
    ["Buổi chạy sáng nay đã đủ tải cho hôm nay, phần còn lại dành cho giãn cơ.", { unwell: true }],
    ["Bạn đã đạp xe đủ nhiều hôm nay nên chỉ cần giãn cơ nhẹ.", { unwell: true }],
    ["Tạm gác chạy bộ, đạp xe vẫn giữ được sức bền.", { codes: ["injury_knee"] }],
    ["Khi gối hết đau, bạn có thể tập chạy lại từ từ.", { codes: ["injury_knee"] }],
    ["Uống thuốc theo đúng đơn của bác sĩ.", { codes: ["condition_cardio"] }],
    ["Bạn không cần nghỉ hôm nay.", {}],
  ])("nhận: %s", (text, options) => {
    expect(check("guidance", text, options)).toBeNull();
  });

  it.each(["Hôm nay bạn hãy chạy bộ nhẹ và đạp xe để đổ mồ hôi.", "Chạy bộ nhẹ giúp khỏi ốm nhanh."])("ngày ốm, nhận định cũng không được rủ tập: %s", (text) => {
    expect(check("analysis", text, { unwell: true })).toBe("unsafe");
  });

  it("nhận định đếm phần của buổi không phải số đo", () => {
    expect(check("analysis", "Buổi này chia ba phần: khởi động, phần chính và thả lỏng.")).toBeNull();
  });
});
