import { HABIT_METRICS } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { HABIT_IMPACT_FORBIDDEN_WORDS, fmtHabitNumber, habitImpactSentence, hasForbiddenWord } from "./habit-impact-copy.js";

describe("habitImpactSentence", () => {
  it("quét chữ: mọi câu (ba chỉ số, hai chiều) có 'liên quan tới' và không chứa từ cấm", () => {
    for (const metric of HABIT_METRICS) {
      for (const delta of [-9, 6.5]) {
        const sentence = habitImpactSentence({ name: "Cà phê sau 14h", metric, delta, withCount: 7, withoutCount: 21 });
        expect(sentence).toContain("liên quan tới");
        expect(hasForbiddenWord(sentence)).toBe(false);
      }
    }
  });

  it.todo("Δ âm thì 'thấp hơn trung bình', Δ dương thì 'cao hơn trung bình'");
  it.todo("đơn vị: HRV là ms, Hồi phục và Giấc ngủ là điểm");
  it.todo("câu ghi số lần có và số lần không của chính chỉ số đó: '(7 lần có, 21 lần không)'");
});

describe("hasForbiddenWord", () => {
  it("bắt từng từ cấm đứng riêng, không bắt chữ chứa nó như 'độ', 'dò', 'vịt'", () => {
    for (const word of HABIT_IMPACT_FORBIDDEN_WORDS) expect(hasForbiddenWord(`HRV thấp ${word} uống bia`)).toBe(true);
    expect(hasForbiddenWord("Nhiệt độ phòng ngủ, dò lại giờ ngủ, ăn vịt quay")).toBe(false);
  });

  it.todo("không phân biệt hoa thường: 'Do' đầu câu vẫn bị bắt");
  it.todo("biên: chuỗi tổ hợp dấu (NFD) vẫn bị bắt sau khi chuẩn hoá NFC");
});

describe("fmtHabitNumber", () => {
  it("số nguyên bỏ ',0': 9 → '9'; số lẻ dùng dấu phẩy: 9,46 → '9,5'; số âm in trị tuyệt đối", () => {
    expect(fmtHabitNumber(9)).toBe("9");
    expect(fmtHabitNumber(9.46)).toBe("9,5");
    expect(fmtHabitNumber(-12.04)).toBe("12");
  });
});
