import { describe, expect, it } from "vitest";
import { formatLabValue, parseDecimalInput } from "./lab-number";

describe("formatLabValue", () => {
  describe("ca thường", () => {
    it("dùng dấu phẩy thập phân: 5.8 hiển thị '5,8'", () => {
      expect(formatLabValue(5.8)).toBe("5,8");
    });
    it("giữ hai chữ số thập phân có ý nghĩa: 1.24 hiển thị '1,24'", () => {
      expect(formatLabValue(1.24)).toBe("1,24");
    });
    it("số nguyên không có phần thập phân: 412 hiển thị '412'", () => {
      expect(formatLabValue(412)).toBe("412");
    });
    it("bỏ số 0 cuối: 6.50 hiển thị '6,5' và 5.0 hiển thị '5'", () => {
      expect(formatLabValue(6.5)).toBe("6,5");
      expect(formatLabValue(5.0)).toBe("5");
    });
    it("nhóm nghìn bằng dấu chấm: 1234 hiển thị '1.234'", () => {
      expect(formatLabValue(1234)).toBe("1.234");
    });
  });

  describe("ca biên", () => {
    it("làm tròn nửa lên ở chữ số thứ hai: 6.855 hiển thị '6,86'", () => {
      expect(formatLabValue(6.855)).toBe("6,86");
    });
    it("làm tròn về 0: 0.004 hiển thị '0'", () => {
      expect(formatLabValue(0.004)).toBe("0");
    });
    it("số âm dùng dấu trừ U+2212: -1.5 hiển thị '−1,5'", () => {
      expect(formatLabValue(-1.5)).toBe("−1,5");
    });
  });

  describe("ca lỗi", () => {
    it("NaN, Infinity, null hoặc undefined hiển thị '—'", () => {
      expect(formatLabValue(Number.NaN)).toBe("—");
      expect(formatLabValue(Number.POSITIVE_INFINITY)).toBe("—");
      expect(formatLabValue(null)).toBe("—");
      expect(formatLabValue(undefined)).toBe("—");
    });
  });
});

describe("parseDecimalInput", () => {
  describe("ca thường", () => {
    it("nhận dấu phẩy: '68,5' là 68.5", () => {
      expect(parseDecimalInput("68,5")).toBe(68.5);
    });
    it("nhận dấu chấm: '68.5' là 68.5", () => {
      expect(parseDecimalInput("68.5")).toBe(68.5);
    });
    it("số nguyên: '172' là 172", () => {
      expect(parseDecimalInput("172")).toBe(172);
    });
    it("bỏ khoảng trắng đầu, cuối và giữa: ' 68, 5 ' là 68.5", () => {
      expect(parseDecimalInput(" 68, 5 ")).toBe(68.5);
    });
  });

  describe("ca biên", () => {
    it("ô rỗng hoặc chỉ khoảng trắng trả null", () => {
      expect(parseDecimalInput("")).toBeNull();
      expect(parseDecimalInput("   ")).toBeNull();
    });
    it("bắt đầu bằng dấu thập phân: ',5' là 0.5 và '.5' là 0.5", () => {
      expect(parseDecimalInput(",5")).toBe(0.5);
      expect(parseDecimalInput(".5")).toBe(0.5);
    });
    it("dấu thập phân ở cuối: '68,' là 68", () => {
      expect(parseDecimalInput("68,")).toBe(68);
    });
    it("'1.234' là 1.234 (một dấu thập phân), không phải một nghìn hai trăm ba mươi bốn", () => {
      expect(parseDecimalInput("1.234")).toBe(1.234);
    });
    it("nhận dấu trừ '-' và '−'", () => {
      expect(parseDecimalInput("-3,5")).toBe(-3.5);
      expect(parseDecimalInput("−3,5")).toBe(-3.5);
    });
  });

  describe("ca lỗi", () => {
    it("chữ trả NaN: 'abc', '68kg', 'sáu mươi'", () => {
      for (const text of ["abc", "68kg", "sáu mươi"]) expect(parseDecimalInput(text)).toBeNaN();
    });
    it("hai dấu thập phân hoặc dấu nghìn trả NaN: '1.234,5', '6,8,5', '1,234.5'", () => {
      for (const text of ["1.234,5", "6,8,5", "1,234.5"]) expect(parseDecimalInput(text)).toBeNaN();
    });
    it("chỉ có dấu: ',', '.', '-' trả NaN", () => {
      for (const text of [",", ".", "-"]) expect(parseDecimalInput(text)).toBeNaN();
    });
    it("ký hiệu khoa học và vô cực trả NaN: '1e3', 'Infinity'", () => {
      for (const text of ["1e3", "Infinity"]) expect(parseDecimalInput(text)).toBeNaN();
    });
  });
});
