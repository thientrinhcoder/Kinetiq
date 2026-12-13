import {
  ExtractLabResultsResponseSchema,
  LabResultListResponseSchema,
  type ExtractLabResultsResponse,
  type LabResultListResponse,
} from "../lab-results.js";

// Phiếu khám mẫu ẩn danh: một lần khám tổng quát ngày 05/12/2026, số đọc đúng như trên phiếu (dấu phẩy
// thập phân đã đổi sang số).

const visit = { measuredOn: "2026-12-05", labName: "Medlatec", source: "photo" as const };
const stamp = { createdAt: "2026-12-05T10:42:00+07:00", updatedAt: "2026-12-05T10:42:00+07:00" };

export const labResultListFixture: LabResultListResponse = LabResultListResponseSchema.parse({
  results: [
    {
      id: "7d1c3c1e-5d0a-4a43-9b8e-2f6f1f0d2a01",
      ...visit,
      analyte: "glucose_fasting",
      name: null,
      value: 5.8,
      unit: "mmol/L",
      refLow: 3.9,
      refHigh: 6.4,
      refText: "3,9 – 6,4",
      outOfRange: false,
      ...stamp,
    },
    {
      id: "7d1c3c1e-5d0a-4a43-9b8e-2f6f1f0d2a02",
      ...visit,
      analyte: "hba1c",
      name: null,
      value: 5.9,
      unit: "%",
      refLow: null,
      refHigh: 5.7,
      refText: "< 5,7",
      outOfRange: true,
      ...stamp,
    },
    {
      id: "7d1c3c1e-5d0a-4a43-9b8e-2f6f1f0d2a03",
      ...visit,
      analyte: "ldl_c",
      name: null,
      value: 3.6,
      unit: "mmol/L",
      refLow: null,
      refHigh: 3.4,
      refText: "< 3,4",
      outOfRange: true,
      ...stamp,
    },
    {
      id: "7d1c3c1e-5d0a-4a43-9b8e-2f6f1f0d2a04",
      ...visit,
      analyte: "uric_acid",
      name: null,
      value: 412,
      unit: "µmol/L",
      refLow: 202,
      refHigh: 416,
      refText: "202 – 416",
      outOfRange: false,
      ...stamp,
    },
    {
      id: "7d1c3c1e-5d0a-4a43-9b8e-2f6f1f0d2a05",
      measuredOn: "2026-06-18",
      labName: null,
      source: "manual",
      analyte: "other",
      name: "Ferritin",
      value: 148,
      unit: "ng/mL",
      refLow: null,
      refHigh: null,
      refText: null,
      outOfRange: null,
      createdAt: "2026-06-18T19:05:00+07:00",
      updatedAt: "2026-06-18T19:05:00+07:00",
    },
  ],
});

/** Kết quả đọc phiếu: một dòng mờ Claude không chắc nên để trống giá trị. */
export const extractLabResultsFixture: ExtractLabResultsResponse = ExtractLabResultsResponseSchema.parse({
  measuredOn: "2026-12-05",
  labName: "Medlatec",
  items: [
    {
      analyte: "glucose_fasting",
      name: null,
      value: 5.8,
      unit: "mmol/L",
      refLow: 3.9,
      refHigh: 6.4,
      refText: "3,9 – 6,4",
      rawText: "Glucose 5,8 mmol/L 3,9 - 6,4",
      confidence: "high",
    },
    {
      analyte: "hba1c",
      name: null,
      value: 5.9,
      unit: "%",
      refLow: null,
      refHigh: 5.7,
      refText: "< 5,7",
      rawText: "HbA1c 5,9 % < 5,7",
      confidence: "high",
    },
    {
      analyte: "triglycerides",
      name: null,
      value: null,
      unit: "mmol/L",
      refLow: null,
      refHigh: 1.7,
      refText: "< 1,7",
      rawText: "Triglycerid 2,?1 mmol/L < 1,7",
      confidence: "low",
    },
  ],
  remainingToday: 7,
});
