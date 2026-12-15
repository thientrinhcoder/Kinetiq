import { describe, expect, it } from "vitest";
import { fixtureMorningAdvice } from "../daily/advice.fixtures.js";
import { cardNumbersOf, extractNumbers, unknownNumbers } from "../daily/number-guard.js";
import { renderMorningMessage, renderProactiveAlertMessage } from "./morning-message.js";

describe("renderMorningMessage", () => {
  it("mọi số trong tin thấy được trên thẻ của cùng bản lời khuyên (chip, dòng, kê bài, an toàn), không lấy từ facts", () => {
    const advice = fixtureMorningAdvice();
    const text = renderMorningMessage(advice);
    expect(unknownNumbers([text], cardNumbersOf(advice))).toEqual([]);
  });

  it("thẻ và tin cùng ngày cho cùng số: mọi chip số của thẻ xuất hiện trong tin hoặc nằm ở chip", () => {
    const advice = fixtureMorningAdvice();
    const text = renderMorningMessage(advice);
    expect(text.split("\n")[0]).toBe("Sáng 11/12/2026 · Hồi phục 78%");
    expect(text).toContain("Chạy bộ 45–60 phút, vùng 4 (151–169 nhịp/phút), Strain mục tiêu 11,9–14,9.");
    const linesNumbers = advice.sections.flatMap((s) => s.lines).flatMap((l) => extractNumbers(l).map((n) => n.value));
    const messageNumbers = extractNumbers(text).map((n) => n.value);
    for (const n of linesNumbers) expect(messageNumbers).toContain(n);
  });

  it("chữ thường: không Markdown, không emoji, kết thúc bằng nguồn", () => {
    const text = renderMorningMessage(fixtureMorningAdvice());
    expect(text).not.toMatch(/[*_`#]|\p{Extended_Pictographic}/u);
    expect(text.endsWith("Viết theo luật. Không thay lời khuyên của bác sĩ.")).toBe(true);
  });

  it.todo("thai kỳ cộng tim mạch: tin ghi Strain tối đa 10,0, đúng số của chip Strain mục tiêu ≤ 10,0");
  it.todo("hai cận Strain mục tiêu trùng nhau: tin chỉ nêu một số, không có khoảng 10,0–10,0");

  it("lỗi: khung khác morning thì ném lỗi", () => {
    expect(() => renderMorningMessage({ ...fixtureMorningAdvice(), window: "training" })).toThrow();
  });
});

describe("renderProactiveAlertMessage", () => {
  it("spo2_low: nêu chuỗi SpO2 và khuyên kiểm tra với bác sĩ, không nêu bệnh", () => {
    const text = renderProactiveAlertMessage("2026-12-12", { code: "spo2_low", series: [89, 88], unit: "pct", baseline: null });
    expect(text).toBe(
      "Kinetiq · 12/12/2026\nNên kiểm tra với bác sĩ: SpO2 khi ngủ 89% → 88% hai đêm liền, dưới mức 90%.\nĐồng hồ đo ở cổ tay có sai số; hôm nay chỉ vận động nhẹ.",
    );
  });

  it("rhr_very_high: nêu chuỗi nhịp nghỉ và nền", () => {
    const text = renderProactiveAlertMessage("2026-12-12", { code: "rhr_very_high", series: [63, 64, 66], unit: "bpm", baseline: 52 });
    expect(text).toContain("nhịp tim nghỉ 63 → 64 → 66 bpm ba ngày liền, cao hơn nền 52 bpm từ 10 trở lên");
  });

  it.todo("illness: câu cảnh báo sắp ốm, khuyên nghỉ");
});
