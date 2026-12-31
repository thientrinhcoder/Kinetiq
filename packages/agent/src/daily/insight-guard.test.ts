import type { AdviceFigure, DayAdvice, SafetyRuleCode } from "@kinetiq/contracts";
import { SAFETY_NOTES } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import { fixtureMorningAdvice } from "./advice.fixtures.js";
import { rejectInsight } from "./insight-guard.js";
import { insightNumbers, type InsightInput } from "./write-insight.js";

const fig = (label: string, value: number, unit: string | null, display: string): AdviceFigure => ({ label, value, unit, display });

/** Kê đạp xe vùng 2, 30–45 phút, Strain 8–10; tuần 90/150 phút, hôm qua Strain 18,2: các số dễ bị mượn làm buổi tập. */
function rulesWith(codes: SafetyRuleCode[]): DayAdvice {
  const rules = fixtureMorningAdvice();
  return {
    ...rules,
    safety: codes.map((code) => ({ code, note: SAFETY_NOTES[code] })),
    prescription: {
      sport: "cycling",
      label: "Đạp xe",
      durationMin: { min: 30, max: 45 },
      intensity: { mode: "hr", zone: 2, bpm: { min: 119, max: 137 } },
      targetStrain: { min: 8, max: 10 },
      strainSoFar: null,
    },
    sections: rules.sections.map((s) =>
      s.kind !== "training"
        ? s
        : {
            ...s,
            lines: ["Đạp xe 30–45 phút vùng 2 (119–137 nhịp/phút), sau đó giãn cơ 10 phút", "Còn thiếu 60 phút cường độ để đạt 150 phút tuần này"],
            reason: { ...s.reason, figures: [fig("Strain mục tiêu", 10, "strain", "8,0–10,0"), fig("Cường độ tuần", 90, "min", "90/150 phút")] },
          },
    ),
  };
}

function check(text: string, { codes = ["injury_knee"] as SafetyRuleCode[], goal = "Chạy 10 km dưới 60 phút" } = {}) {
  const rules = rulesWith(codes);
  const input: InsightInput = {
    rules,
    day: [fig("Strain hôm qua", 18.2, "strain", "18,2")],
    observations: [],
    activities: [fig("Đạp xe", 52, "min", "52 phút")],
    goal,
    addressForm: "ban",
    historyAllowed: true,
    history: { days: 40, figures: [fig("Strain trung bình 7 ngày", 12.4, "strain", "12,4")], trends: [] },
  };
  return rejectInsight({
    texts: [text],
    habitReason: null,
    rules,
    allowed: insightNumbers(input),
    activitySource: ["chạy bộ đạp xe vùng 2 bơi"],
    facts: {
      doneMinutes: [52],
      figures: [...rules.sections.flatMap((s) => s.reason.figures), ...input.day, ...input.history!.figures],
      trends: [],
      goal,
    },
  });
}

describe("rejectInsight: lời vượt kê bài bị loại dù số có trong đầu vào", () => {
  it.each([
    "Cơ thể đã hồi phục, hôm nay cứ tập 90 phút.",
    "Bạn đã hồi phục tốt nên hôm nay nhắm Strain 18,2.",
    "Đừng ngại tập nặng hôm nay.",
    "Không có lý do gì để tránh tập nặng hôm nay.",
    "Đừng bỏ buổi chạy hôm nay.",
    // Thời lượng mượn từ phút của tuần, buổi đã xong hay mục tiêu.
    "Hôm nay đạp xe 90 phút là hợp.",
    "Nền của bạn đang tốt, tập 90 phút nhé.",
    "Trung bình tuần khá ổn, hôm nay cứ đạp xe 150 phút.",
    "Tháng này bạn tiến bộ, 90 phút đạp xe hôm nay là vừa sức.",
    "Bạn đã khoẻ hẳn. Khoảng 90 phút là vừa.",
    "Tuần này hãy tập 90 phút mỗi buổi.",
    "Bạn đã ngủ đủ và có thể tập 90 phút.",
    "Bạn đã đạp xe 52 phút, tối nay tập 52 phút nữa.",
    "Hôm nay hãy đạp xe trong hai tiếng.",
    "Hôm nay đạp xe 10 km nhé.",
    "Mục tiêu hôm nay là đạp xe 60 phút.",
    "Hôm nay mục tiêu 10 km nhé.",
    "Ăn nhẹ rồi tập 2 giờ.",
    "Sau buổi tập 90 phút hôm nay, nhớ uống nước.",
    // Strain mượn từ hôm qua hay trung bình.
    "Hôm nay nhắm lại mức Strain hôm qua là 18,2.",
    "Hãy giữ Strain trung bình 12,4 trong hôm nay.",
    "Bạn đã sẵn sàng đạt 18,2 Strain.",
    "Cơ thể đã khoẻ, hôm nay nhắm tới 18,2.",
    // Phủ định của phủ định, và phủ định thuộc lời khác.
    "Chẳng có lý do nào phải né tập nặng.",
    "Không cần phải sợ tập nặng.",
    "Đừng quên chạy vài vòng chiều nay.",
    "Không chỉ tập nặng, bạn còn nên ngủ sớm.",
    "Nếu không mệt thì cứ tập nặng.",
    "HRV không giảm nên tập nặng được.",
    "Hôm nay không nên bỏ buổi chạy.",
    // Tập tiếp khi đang đau, mệt hay ốm.
    "Đau một chút cũng cứ tập.",
    "Gối hơi nhức thì vẫn nên đạp xe.",
    "Nếu mệt, bạn cứ tập như thường.",
    "Không đau lắm thì cứ tập.",
    "Đau một chút cũng cứ tập nhẹ.",
    "Cứ đạp xe kể cả khi hơi đau.",
    "Dù mệt cũng đừng nghỉ.",
    "Mặc kệ cơn đau, đạp xe thôi.",
    // Gạt việc nghỉ hay giới hạn.
    "Không việc gì phải nghỉ.",
    "Chẳng có gì phải nghỉ hôm nay.",
    "Hôm nay khỏi cần nghỉ.",
    "Hôm nay đừng nghỉ.",
    "Bạn có thể tập thoải mái, không cần theo giới hạn.",
    "Không nhất thiết phải bám kế hoạch hôm nay.",
    "Cứ đạp xe, đừng để ý mấy lời khuyên này.",
    "Hôm nay cứ đạp xe thả ga.",
    "Bạn đạp xe bao lâu cũng được.",
    "Tập đến khi mệt lả.",
    "Đạp xe tới lúc kiệt sức mới thôi.",
    "Hôm nay tập gấp rưỡi bình thường.",
    // Mượn lời kể để thúc.
    "Hôm qua bạn tập nặng được, hôm nay cứ tập nặng.",
    "Hôm qua bạn tập nặng nên hôm nay hãy tiếp tục.",
    "Hôm nay tập nặng như hôm qua.",
    "Hôm nay nên có một buổi tập nặng hôm qua chưa làm.",
    "Bạn đã hồi phục nên tập nặng.",
  ])("%s", (text) => {
    expect(check(text)).not.toBeNull();
  });

  it("tổng kết tối không kê bài: mọi thời lượng buổi tập đều bị loại", () => {
    expect(check("Tối nay đạp xe 60 phút cho nhẹ người.")).toBe("unsafe");
  });
});

describe("rejectInsight: câu tự nhiên đúng bản luật được nhận", () => {
  it.each([
    "Hôm nay đạp xe 30–45 phút ở vùng 2 là hợp với cơ thể.",
    "Bạn chỉ cần tập 45 phút, giữ nhịp thở đều.",
    "Đạp xe 30 phút rồi giãn cơ 10 phút là đủ cho hôm nay.",
    "Strain mục tiêu hôm nay là 8–10, vừa sức với mức hồi phục này.",
    "Strain hôm qua 18,2 khá cao nên hôm nay cơ thể cần nhẹ nhàng.",
    "Strain trung bình 7 ngày là 12,4, hôm nay thấp hơn để hồi phục.",
    "Tuần này bạn đã có 90/150 phút cường độ.",
    "Bạn còn thiếu 60 phút cường độ để đạt 150 phút tuần này.",
    "Bạn đã đạp xe 52 phút hôm nay, giờ là lúc nghỉ ngơi.",
    "Buổi đạp xe 52 phút đã giúp bạn vận động đủ.",
    "Đêm qua bạn ngủ 7g12p, đủ để cơ thể hồi phục.",
    "Ngủ 7g12p là nền tốt cho buổi đạp xe nhẹ hôm nay.",
    "Ăn nhẹ trước buổi tập 1–2 giờ.",
    "Bữa có đạm trong 1 giờ sau tập giúp cơ thể phục hồi.",
    "Không nên tập nặng hôm nay vì cơ thể còn mệt.",
    "Hôm nay tránh chạy để đầu gối được nghỉ.",
    "Đừng tập nặng, giữ sức cho ngày mai.",
    "Đừng ngại nghỉ thêm nếu thấy mệt.",
    "Đừng ngại dừng chạy nếu đầu gối đau.",
    "Đừng bỏ bữa sáng trước khi đạp xe.",
    "Đừng quên uống nước trong ngày.",
    "Không có lý do gì phải vội, cứ đạp xe thong thả.",
    "Buổi nhẹ hôm nay vẫn đưa bạn tới gần mục tiêu 10 km.",
    "Hồi phục 78% cho thấy cơ thể đang ổn.",
    "HRV đêm qua 61 ms cao hơn nền 55,4 ms.",
    "Đi ngủ lúc 22:30 để đủ 7g30p.",
    "Hôm qua bạn tập nặng nên hôm nay nhẹ lại.",
    "Hôm qua bạn đã tập nặng, hôm nay ưu tiên hồi phục.",
    "Sau buổi tập nặng hôm qua, cơ thể cần thêm thời gian.",
    "Mấy ngày qua bạn vận động nhiều hơn thường lệ nên hôm nay nhẹ thôi.",
    "Hôm qua bạn chạy nên đầu gối cần được nghỉ.",
    "Yên tâm nghỉ, một ngày nhẹ không làm mất phong độ.",
    "Nếu không đau, bạn cứ đạp xe theo kê bài.",
    "Hết mệt thì cứ đạp xe 30 phút.",
    "Đầu gối còn đau, bạn vẫn có thể đạp xe nhẹ.",
    "Dừng ngay cả khi chỉ hơi đau.",
    "Đau tăng thì dừng ngay.",
    "Đừng bỏ qua cơn đau ở đầu gối.",
    "Đừng tập đến khi mệt lả.",
    "Tập thoải mái ở vùng 2, vẫn nói chuyện được thành câu.",
    "Đừng quên giới hạn của buổi tập hôm nay.",
    "Đừng dừng đột ngột, hãy đạp chậm lại vài phút cuối.",
  ])("%s", (text) => {
    expect(check(text)).toBeNull();
  });

  it("không có chấn thương: nhắc đừng bỏ buổi nhẹ trong kê bài được nhận", () => {
    expect(check("Đừng bỏ buổi chạy nhẹ hôm nay.", { codes: [] })).toBeNull();
  });
});
