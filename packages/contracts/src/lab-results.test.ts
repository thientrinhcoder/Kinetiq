import { describe, expect, it } from "vitest";
import { extractLabResultsFixture, labResultListFixture } from "./fixtures/lab-results.js";
import {
  CreateLabResultsRequestSchema,
  ExtractedLabItemSchema,
  LAB_ANALYTES,
  UpdateLabResultRequestSchema,
  convertLabValue,
  isOutOfReferenceRange,
} from "./lab-results.js";

describe("danh mục xét nghiệm", () => {
  it("có 12 chỉ số trong danh mục, mỗi chỉ số ít nhất một đơn vị", () => {
    expect(Object.keys(LAB_ANALYTES)).toHaveLength(12);
    for (const { units } of Object.values(LAB_ANALYTES)) expect(units.length).toBeGreaterThan(0);
  });
});

describe("convertLabValue", () => {
  it("đổi glucose 5,8 mmol/L sang mg/dL và ngược lại", () => {
    expect(convertLabValue("glucose_fasting", 5.8, "mmol/L", "mg/dL")).toBeCloseTo(104.49, 2);
    expect(convertLabValue("glucose_fasting", 104.49, "mg/dL", "mmol/L")).toBeCloseTo(5.8, 2);
  });
  it("đổi HbA1c 5,9 % sang 41 mmol/mol", () => {
    expect(convertLabValue("hba1c", 5.9, "%", "mmol/mol")).toBeCloseTo(40.98, 2);
    expect(convertLabValue("hba1c", 40.98, "mmol/mol", "%")).toBeCloseTo(5.9, 2);
  });
  it("đổi acid uric 412 µmol/L sang 6,93 mg/dL", () => {
    expect(convertLabValue("uric_acid", 412, "µmol/L", "mg/dL")).toBeCloseTo(6.93, 2);
  });
  it("trả null khi không có quy đổi hoặc đơn vị lạ", () => {
    expect(convertLabValue("alt", 38, "U/L", "µkat/L")).toBeNull();
    expect(convertLabValue("other", 148, "ng/mL", "µg/L")).toBeNull();
    expect(convertLabValue("ldl_c", 3.6, "mmol/L", "mmol/L")).toBe(3.6);
  });
  it.todo("cholesterol, LDL-C, HDL-C dùng 38,67; triglycerid dùng 88,57; creatinin dùng 88,4");
});

describe("isOutOfReferenceRange", () => {
  it("null khi phiếu không có khoảng tham chiếu", () => {
    expect(isOutOfReferenceRange(148, null, null)).toBeNull();
  });
  it("HbA1c 5,9 % với < 5,7 là ngoài khoảng; glucose 5,8 trong 3,9–6,4 là trong khoảng", () => {
    expect(isOutOfReferenceRange(5.9, null, 5.7)).toBe(true);
    expect(isOutOfReferenceRange(5.8, 3.9, 6.4)).toBe(false);
  });
  it.todo("biên: giá trị bằng đúng cận dưới hoặc cận trên là trong khoảng");
});

describe("LabResultSchema và fixture", () => {
  it("nhận fixture danh sách và fixture đọc phiếu", () => {
    expect(labResultListFixture.results).toHaveLength(5);
    expect(extractLabResultsFixture.items.some((i) => i.confidence === "low" && i.value === null)).toBe(true);
  });
  it.todo("từ chối dòng other không có tên và dòng glucose có đơn vị \"mg%\"");
  it.todo("từ chối refLow lớn hơn refHigh");
});

describe("CreateLabResultsRequestSchema", () => {
  const line = { analyte: "glucose_fasting", value: 5.8, unit: "mmol/L" } as const;

  it("nhận một lần khám có một dòng, không có khoảng tham chiếu", () => {
    expect(CreateLabResultsRequestSchema.safeParse({ measuredOn: "2026-12-05", source: "manual", items: [line] }).success).toBe(true);
  });
  it("từ chối 0 dòng và 41 dòng", () => {
    const body = (n: number) => ({ measuredOn: "2026-12-05", source: "manual", items: Array.from({ length: n }, () => line) });
    expect(CreateLabResultsRequestSchema.safeParse(body(0)).success).toBe(false);
    expect(CreateLabResultsRequestSchema.safeParse(body(40)).success).toBe(true);
    expect(CreateLabResultsRequestSchema.safeParse(body(41)).success).toBe(false);
  });
  it.todo("từ chối measuredOn sai định dạng \"05/12/2026\" và source \"ocr\"");
});

describe("UpdateLabResultRequestSchema", () => {
  it("nhận thân chỉ đổi giá trị; từ chối thân rỗng", () => {
    expect(UpdateLabResultRequestSchema.safeParse({ value: 5.6 }).success).toBe(true);
    expect(UpdateLabResultRequestSchema.safeParse({}).success).toBe(false);
  });
  it.todo("đổi analyte sang other mà gửi name null thì bị từ chối; không gửi name thì để API kiểm sau khi gộp");
});

describe("ExtractedLabItemSchema", () => {
  it("dòng đọc không chắc phải để trống giá trị", () => {
    const item = { analyte: "hdl_c", name: null, value: 1.2, unit: "mmol/L", refLow: null, refHigh: null, refText: null, rawText: "HDL 1,2", confidence: "low" };
    expect(ExtractedLabItemSchema.safeParse(item).success).toBe(false);
  });
  it.todo("ExtractLabResultsResponseSchema từ chối remainingToday âm hoặc lớn hơn 10");
});
