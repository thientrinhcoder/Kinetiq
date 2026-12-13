import type { LabResult } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import {
  analyteDisplayName,
  analyteKey,
  countLatestOutOfRange,
  describeReference,
  describeVisit,
  formatLabQuantity,
  formatLocalDate,
  groupVisits,
  latestPerAnalyte,
} from "./lab-results-logic";

let counter = 0;

function line(overrides: Partial<LabResult> & Pick<LabResult, "analyte" | "measuredOn">): LabResult {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${counter.toString().padStart(12, "0")}`,
    labName: null,
    source: "manual",
    name: null,
    value: 5,
    unit: "mmol/L",
    refLow: null,
    refHigh: null,
    refText: null,
    outOfRange: null,
    createdAt: `2026-12-0${(counter % 9) + 1}T10:00:00+07:00`,
    updatedAt: "2026-12-05T10:00:00+07:00",
    ...overrides,
  };
}

describe("groupVisits", () => {
  describe("ca thường", () => {
    it("nhóm theo cặp (ngày, nơi khám), lần khám mới nhất trước", () => {
      const visits = groupVisits([
        line({ analyte: "hba1c", measuredOn: "2026-06-14", labName: "Phòng khám Đa khoa Hoà Hảo", unit: "%" }),
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", labName: "Medlatec" }),
        line({ analyte: "hdl_c", measuredOn: "2026-12-05", labName: "Medlatec" }),
      ]);
      expect(visits.map((visit) => [visit.measuredOn, visit.labName, visit.results.length])).toEqual([
        ["2026-12-05", "Medlatec", 2],
        ["2026-06-14", "Phòng khám Đa khoa Hoà Hảo", 1],
      ]);
    });

    it("trong một lần khám: theo thứ tự danh mục, rồi chỉ số khác theo tên A–Z", () => {
      const [visit] = groupVisits([
        line({ analyte: "other", name: "Vitamin D (25-OH)", measuredOn: "2026-12-05", unit: "ng/mL" }),
        line({ analyte: "ast", measuredOn: "2026-12-05", unit: "U/L" }),
        line({ analyte: "other", name: "Ferritin", measuredOn: "2026-12-05", unit: "ng/mL" }),
        line({ analyte: "glucose_fasting", measuredOn: "2026-12-05" }),
        line({ analyte: "ldl_c", measuredOn: "2026-12-05" }),
      ]);
      expect(visit?.results.map((result) => analyteDisplayName(result))).toEqual([
        "Glucose lúc đói",
        "LDL-C",
        "AST (GOT)",
        "Ferritin",
        "Vitamin D (25-OH)",
      ]);
    });
  });

  describe("ca biên", () => {
    it("cùng ngày, hai nơi khác nhau là hai lần khám; có nơi khám đứng trước, không ghi nơi đứng sau", () => {
      const visits = groupVisits([
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", labName: null }),
        line({ analyte: "hdl_c", measuredOn: "2026-12-05", labName: "Medlatec" }),
      ]);
      expect(visits.map((visit) => visit.labName)).toEqual(["Medlatec", null]);
    });

    it("danh sách rỗng không có lần khám nào", () => {
      expect(groupVisits([])).toEqual([]);
    });

    it("hai dòng cùng chỉ số trong một lần khám giữ cả hai, dòng nhập trước đứng trước", () => {
      const first = line({ analyte: "ldl_c", measuredOn: "2026-12-05", createdAt: "2026-12-05T09:00:00+07:00" });
      const second = line({ analyte: "ldl_c", measuredOn: "2026-12-05", createdAt: "2026-12-05T10:00:00+07:00" });
      const [visit] = groupVisits([second, first]);
      expect(visit?.results.map((result) => result.id)).toEqual([first.id, second.id]);
    });
  });
});

describe("describeVisit", () => {
  it("có nơi khám: 'Medlatec · 2 chỉ số'", () => {
    const [visit] = groupVisits([
      line({ analyte: "ldl_c", measuredOn: "2026-12-05", labName: "Medlatec" }),
      line({ analyte: "hdl_c", measuredOn: "2026-12-05", labName: "Medlatec" }),
    ]);
    expect(visit && describeVisit(visit)).toBe("Medlatec · 2 chỉ số");
  });

  it("không có nơi khám: 'Không ghi nơi khám · 1 chỉ số'", () => {
    expect(describeVisit({ labName: null, results: [line({ analyte: "ldl_c", measuredOn: "2026-12-05" })] })).toBe(
      "Không ghi nơi khám · 1 chỉ số",
    );
  });
});

describe("latestPerAnalyte và countLatestOutOfRange", () => {
  describe("ca thường", () => {
    it("LDL-C 3,6 (ngoài khoảng) ngày 18/06/2026 rồi 3,1 (trong khoảng) ngày 05/12/2026: không tính, không hiện thẻ", () => {
      const results = [
        line({ analyte: "ldl_c", measuredOn: "2026-06-18", value: 3.6, refHigh: 3.4, outOfRange: true }),
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", value: 3.1, refHigh: 3.4, outOfRange: false }),
      ];
      expect(latestPerAnalyte(results).map((result) => result.value)).toEqual([3.1]);
      expect(countLatestOutOfRange(results)).toBe(0);
    });

    it("đảo lại: kết quả mới nhất ngoài khoảng thì tính", () => {
      const results = [
        line({ analyte: "ldl_c", measuredOn: "2026-06-18", value: 3.1, refHigh: 3.4, outOfRange: false }),
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", value: 3.6, refHigh: 3.4, outOfRange: true }),
      ];
      expect(countLatestOutOfRange(results)).toBe(1);
    });

    it("đếm số chỉ số, không đếm số dòng: ba chỉ số ngoài khoảng, một chỉ số có hai lần đo đều ngoài", () => {
      const results = [
        line({ analyte: "ldl_c", measuredOn: "2026-06-18", outOfRange: true }),
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", outOfRange: true }),
        line({ analyte: "hba1c", measuredOn: "2026-12-05", unit: "%", outOfRange: true }),
        line({ analyte: "triglycerides", measuredOn: "2026-12-05", outOfRange: true }),
        line({ analyte: "hdl_c", measuredOn: "2026-12-05", outOfRange: false }),
      ];
      expect(countLatestOutOfRange(results)).toBe(3);
    });
  });

  describe("ca biên", () => {
    it("chỉ số other tính theo tên, không phân biệt hoa thường: 'Ferritin' và 'ferritin ' là một chỉ số", () => {
      const results = [
        line({ analyte: "other", name: "Ferritin", measuredOn: "2026-06-18", unit: "ng/mL", outOfRange: true }),
        line({ analyte: "other", name: "ferritin ", measuredOn: "2026-12-05", unit: "ng/mL", outOfRange: false }),
      ];
      expect(latestPerAnalyte(results)).toHaveLength(1);
      expect(countLatestOutOfRange(results)).toBe(0);
    });

    it("hai chỉ số other khác tên là hai chỉ số riêng", () => {
      const results = [
        line({ analyte: "other", name: "Ferritin", measuredOn: "2026-12-05", unit: "ng/mL", outOfRange: true }),
        line({ analyte: "other", name: "Vitamin D", measuredOn: "2026-12-05", unit: "ng/mL", outOfRange: true }),
      ];
      expect(countLatestOutOfRange(results)).toBe(2);
    });

    it("cùng ngày đo: dòng nhập sau (createdAt muộn hơn) là mới nhất", () => {
      const results = [
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", outOfRange: true, createdAt: "2026-12-05T09:00:00+07:00" }),
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", outOfRange: false, createdAt: "2026-12-05T11:00:00+07:00" }),
      ];
      expect(countLatestOutOfRange(results)).toBe(0);
    });

    it("kết quả mới nhất không có khoảng tham chiếu (outOfRange null) không tính là ngoài khoảng", () => {
      const results = [
        line({ analyte: "ldl_c", measuredOn: "2026-06-18", outOfRange: true }),
        line({ analyte: "ldl_c", measuredOn: "2026-12-05", outOfRange: null }),
      ];
      expect(countLatestOutOfRange(results)).toBe(0);
    });

    it("danh sách rỗng: 0", () => {
      expect(countLatestOutOfRange([])).toBe(0);
    });
  });
});

describe("analyteKey", () => {
  it("chỉ số danh mục dùng mã; other dùng tên đã gộp khoảng trắng và hạ chữ thường", () => {
    expect(analyteKey({ analyte: "ldl_c", name: null })).toBe("ldl_c");
    expect(analyteKey({ analyte: "other", name: "  Vitamin   D " })).toBe("other:vitamin d");
  });

  it("other chưa có tên dùng nhãn 'Chỉ số khác'", () => {
    expect(analyteDisplayName({ analyte: "other", name: null })).toBe("Chỉ số khác");
  });
});

describe("describeReference", () => {
  const base = { refLow: null, refHigh: null, refText: null, unit: "mmol/L" };

  it("đủ hai cận: 'Tham chiếu 3,9–6,4 mmol/L', đọc 'từ 3,9 đến 6,4'", () => {
    expect(describeReference({ ...base, refLow: 3.9, refHigh: 6.4 })).toEqual({
      visible: "Tham chiếu 3,9–6,4 mmol/L",
      spoken: "Tham chiếu từ 3,9 đến 6,4 mmol/L",
    });
  });

  it("chỉ cận trên: '≤', đọc 'nhỏ hơn hoặc bằng'", () => {
    expect(describeReference({ ...base, refHigh: 5.2 })).toEqual({
      visible: "Tham chiếu ≤ 5,2 mmol/L",
      spoken: "Tham chiếu nhỏ hơn hoặc bằng 5,2 mmol/L",
    });
  });

  it("chỉ cận dưới: '≥', đọc 'lớn hơn hoặc bằng'", () => {
    expect(describeReference({ ...base, refLow: 1.03 })).toEqual({
      visible: "Tham chiếu ≥ 1,03 mmol/L",
      spoken: "Tham chiếu lớn hơn hoặc bằng 1,03 mmol/L",
    });
  });

  it("không có số mà có chữ trên phiếu: 'Trên phiếu: Âm tính'", () => {
    expect(describeReference({ ...base, refText: "Âm tính" }).visible).toBe("Trên phiếu: Âm tính");
  });

  it("có số thì dùng số, không dùng chữ trên phiếu", () => {
    expect(describeReference({ ...base, refHigh: 5.7, refText: "< 5,7", unit: "%" }).visible).toBe("Tham chiếu ≤ 5,7 %");
  });

  it("không có gì: 'Phiếu không ghi khoảng tham chiếu'", () => {
    expect(describeReference(base).visible).toBe("Phiếu không ghi khoảng tham chiếu");
  });

  it("đơn vị rỗng (other không ghi đơn vị) không để thừa khoảng trắng", () => {
    expect(describeReference({ ...base, unit: "", refLow: 30, refHigh: 100 }).visible).toBe("Tham chiếu 30–100");
  });
});

describe("formatLabQuantity", () => {
  it("giá trị kèm đơn vị, dấu phẩy thập phân", () => {
    expect(formatLabQuantity(5.8, "mmol/L")).toBe("5,8 mmol/L");
    expect(formatLabQuantity(128, "mmHg")).toBe("128 mmHg");
    expect(formatLabQuantity(1.24, "mmol/L")).toBe("1,24 mmol/L");
  });

  it("đơn vị rỗng chỉ còn số", () => {
    expect(formatLabQuantity(24, "")).toBe("24");
  });
});

describe("formatLocalDate", () => {
  it("2026-12-05 thành 05/12/2026, không lệch ngày theo múi giờ", () => {
    expect(formatLocalDate("2026-12-05")).toBe("05/12/2026");
  });

  it("chuỗi không đúng dạng ngày thành '—'", () => {
    expect(formatLocalDate("05/12/2026")).toBe("—");
    expect(formatLocalDate("")).toBe("—");
  });
});
