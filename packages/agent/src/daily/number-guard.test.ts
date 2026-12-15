import { describe, expect, it } from "vitest";
import { fixtureMorningAdvice } from "./advice.fixtures.js";
import { AllowedNumbers, adviceTexts, cardNumbersOf, checkAdviceNumbers, extractNumbers, unknownNumbers } from "./number-guard.js";

describe("extractNumbers", () => {
  it("đọc số kiểu Việt Nam: 7g12p là 432 phút, 22:30 là 1350 phút, 12,4 thập phân, 8.432 là tám nghìn", () => {
    expect(extractNumbers("ngủ 7g12p").map((n) => n.value)).toEqual([432]);
    expect(extractNumbers("đi ngủ lúc 22:30").map((n) => n.value)).toEqual([1350]);
    expect(extractNumbers("Strain 12,4").map((n) => n.value)).toEqual([12.4]);
    expect(extractNumbers("8.432 bước, uống 2.025 ml").map((n) => n.value)).toEqual([8432, 2025]);
  });

  it("biên: khoảng 1–2, chuỗi 58 → 49, phần trăm 93%, thập phân chấm 1.5 đều tách đúng", () => {
    expect(extractNumbers("1–2 giờ, HRV 58 → 49 ms, Hồi phục 93%, 1.5").map((n) => n.value)).toEqual([1, 2, 58, 49, 93, 1.5]);
  });

  it("tên riêng SpO2 không tính là số 2", () => {
    expect(extractNumbers("SpO2 khi ngủ 89%").map((n) => n.value)).toEqual([89]);
  });
});

describe("AllowedNumbers", () => {
  it("chữ có Strain 14 khi facts chỉ có 12 thì có số lạ", () => {
    const allowed = new AllowedNumbers().addDeep({ targetStrain: 12 });
    expect(unknownNumbers(["Strain 14 hôm nay"], allowed).map((n) => n.value)).toEqual([14]);
    expect(unknownNumbers(["Strain 12 hôm nay"], allowed)).toEqual([]);
  });

  it("7g12p khớp figure 432 phút; 7 giờ 12 phút cũng khớp", () => {
    const allowed = new AllowedNumbers().addFigure({ label: "Ngủ đêm qua", value: 432, unit: "min", display: "7g12p" });
    expect(unknownNumbers(["Đêm qua ngủ 7g12p", "tức 7 giờ 12 phút"], allowed)).toEqual([]);
  });

  it("số thực trong facts cho phép bản làm tròn hiển thị: 93,26 cho 93", () => {
    expect(new AllowedNumbers().add(93.26).has(93)).toBe(true);
    expect(new AllowedNumbers().add(93.26).has(94)).toBe(false);
  });
});

describe("checkAdviceNumbers", () => {
  it("bản luật luôn qua bộ kiểm số của chính nó", () => {
    const rules = fixtureMorningAdvice();
    expect(checkAdviceNumbers(rules, rules)).toEqual({ ok: true, unknown: [] });
  });

  it("thêm một số lạ vào một dòng thì bị loại", () => {
    const rules = fixtureMorningAdvice();
    const tampered = { ...rules, sections: rules.sections.map((s, i) => (i === 1 ? { ...s, lines: [...s.lines.slice(0, 3), "Uống 3.333 ml nước"] } : s)) };
    const result = checkAdviceNumbers(tampered, rules);
    expect(result.ok).toBe(false);
    expect(result.unknown.map((n) => n.value)).toEqual([3333]);
  });

  it("ngày của lời khuyên được phép trong chữ tin", () => {
    const rules = fixtureMorningAdvice();
    expect(unknownNumbers(["Sáng 11/12/2026"], cardNumbersOf(rules))).toEqual([]);
    expect(adviceTexts(rules).length).toBeGreaterThan(6);
  });

  it.todo("số âm: −9 ms khớp Δ thói quen −9; 9 ms không dấu thì là số lạ khi bản luật chỉ có −9");
  it.todo("đơn vị: 93% có trong chip Hồi phục, 93 bpm thì là số lạ");
  it.todo("vùng: bản luật kê vùng 3, chữ mô hình ghi vùng 5 thì là số lạ dù 5 có ở chỗ khác không kèm đơn vị");
  it.todo("chữ số toàn chiều rộng ２５ đọc thành 25 sau NFKC; chữ số hệ khác luôn là số lạ");
  it.todo("số viết bằng chữ: bảy giờ, hai buổi, hai mươi lăm, mười hai, một trăm là số và phải có trong bản luật");
  it.todo("bản luật có câu hai đêm liền thì chữ mô hình nói hai đêm vẫn đạt");
  it.todo("facts có ngày ISO 2026-12-14 hay khoá date, weekStart, id, skipped: không mở rộng tập số được phép, Strain 14 vẫn là số lạ");
  it.todo("biên: chữ không có số nào luôn đạt");
});
