import { describe, expect, it } from "vitest";
import { CircleDashed, Signal, SignalHigh, SignalLow, SignalMedium } from "lucide-react";
import { scoreBand, scoreBandIcon } from "./score-bands";

describe("scoreBand: Hồi phục", () => {
  it.each([
    [0, "red", "Cần nghỉ ngơi", "recovery-low"],
    [33, "red", "Cần nghỉ ngơi", "recovery-low"],
    [34, "yellow", "Hồi phục vừa", "recovery-fair"],
    [66, "yellow", "Hồi phục vừa", "recovery-fair"],
    [67, "green", "Hồi phục tốt", "recovery-good"],
    [100, "green", "Hồi phục tốt", "recovery-good"],
  ])("%i → %s, nhãn '%s', token %s", (value, band, label, colorToken) => {
    expect(scoreBand("recovery", value)).toEqual({ band, label, colorToken });
  });
});

describe("scoreBand: Giấc ngủ", () => {
  it.each([
    [0, "insufficient", "Thiếu"],
    [33, "insufficient", "Thiếu"],
    [34, "insufficient", "Thiếu"],
    [66, "insufficient", "Thiếu"],
    [67, "insufficient", "Thiếu"],
    [69, "insufficient", "Thiếu"],
    [70, "sufficient", "Đủ"],
    [84, "sufficient", "Đủ"],
    [85, "optimal", "Tối ưu"],
    [100, "optimal", "Tối ưu"],
  ])("%i → %s, nhãn '%s'", (value, band, label) => {
    expect(scoreBand("sleep", value)).toEqual({ band, label, colorToken: "sleep" });
  });
});

describe("scoreBand: Strain", () => {
  it.each([
    [0, "rest", "Ít vận động"],
    [5.9, "rest", "Ít vận động"],
    [6, "light", "Nhẹ"],
    [9.9, "light", "Nhẹ"],
    [10, "moderate", "Vừa"],
    [13.9, "moderate", "Vừa"],
    [14, "high", "Cao"],
    [17.9, "high", "Cao"],
    [18, "very_high", "Rất cao"],
    [21, "very_high", "Rất cao"],
  ])("%d → %s, nhãn '%s'", (value, band, label) => {
    expect(scoreBand("strain", value)).toEqual({ band, label, colorToken: "strain" });
  });

  it.todo("năm giá trị mẫu bảng §6.3 (3,1 · 7,1 · 11,1 · 15,6 · 20,9) rơi đúng năm mức theo thứ tự");
});

describe("scoreBandIcon: Strain", () => {
  it("mức Ít vận động dùng vòng nét đứt, bốn mức còn lại giữ thang vạch", () => {
    expect(scoreBandIcon("strain", "rest")).toBe(CircleDashed);
    expect(scoreBandIcon("strain", "light")).toBe(SignalLow);
    expect(scoreBandIcon("strain", "moderate")).toBe(SignalMedium);
    expect(scoreBandIcon("strain", "high")).toBe(SignalHigh);
    expect(scoreBandIcon("strain", "very_high")).toBe(Signal);
  });
});

describe("scoreBand: làm tròn trước khi xếp dải", () => {
  it.todo("Hồi phục 66,5 hiển thị 67 và xếp dải xanh, không lệch giữa số và màu");
  it.todo("Hồi phục 66,4 hiển thị 66 và xếp dải vàng");
  it.todo("Hồi phục 33,5 hiển thị 34 và xếp dải vàng");
  it.todo("Giấc ngủ 84,5 hiển thị 85 và xếp dải Tối ưu; 69,4 hiển thị 69 và xếp dải Thiếu");
  it.todo("Strain 9,96 hiển thị 10,0 và xếp mức Vừa; 17,94 hiển thị 17,9 và xếp mức Cao");
});

describe("scoreBand: giá trị thiếu hoặc ngoài thang", () => {
  it.todo("null, undefined, NaN, Infinity trả null cho cả ba loại điểm");
  it.todo("Hồi phục âm kẹp về 0 (dải đỏ), trên 100 kẹp về 100 (dải xanh)");
  it.todo("Strain trên 21 kẹp về 21 (Rất cao), âm kẹp về 0 (Ít vận động)");
});

describe("formatScore", () => {
  it.todo("Hồi phục và Giấc ngủ hiển thị số nguyên: 72,4 → '72', 0 → '0', 100 → '100'");
  it.todo("Strain luôn một chữ số thập phân với dấu phẩy: 11 → '11,0', 7,14 → '7,1', 0 → '0,0', 21 → '21,0'");
  it.todo("giá trị thiếu hiển thị '—'");
  it.todo("chuỗi hiển thị và dải luôn dùng cùng một giá trị đã làm tròn (roundScore)");
});

describe("scoreBandAriaLabel", () => {
  it.todo("đọc đủ tên điểm, số và nhãn dải: 'Hồi phục 67 phần trăm, Hồi phục tốt'");
  it.todo("Giấc ngủ đọc 'Giấc ngủ 85 phần trăm, mức Tối ưu'");
  it.todo("Strain đọc 'Strain 11,0 trên 21, mức Vừa'");
  it.todo("giá trị thiếu đọc 'Hồi phục: chưa có dữ liệu'");
});
