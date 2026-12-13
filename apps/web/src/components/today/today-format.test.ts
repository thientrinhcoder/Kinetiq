import type { MetricTile } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { describeMetricTile, stressQualifierLabel } from "./today-format";

const tile = (patch: Partial<MetricTile> & Pick<MetricTile, "key" | "unit">): MetricTile => ({
  value: null,
  deltaFromBaseline: null,
  secondaryValue: null,
  qualifier: null,
  asOfDate: null,
  ...patch,
});

describe("formatDurationDelta", () => {
  it.todo("12 → '+12p', -65 → '−1g05p' với dấu trừ U+2212, 0 → '0p' không dấu");
  it.todo("null hoặc không hợp lệ → '—'");
});

describe("describeMetricTile", () => {
  it.todo("432 phút → giá trị '7g12p', không đơn vị; 45 phút → '45p'");
  it.todo("8432 bước → '8.432' đơn vị 'bước'");
  it.todo("HRV 58 ms, delta +4 → '+4 ms so với nền'; nhịp tim nghỉ 52 bpm, delta -3 → '−3 bpm so với nền'");
  it.todo("deltaFromBaseline null → không có dòng so với nền");
  it.todo("value null → value null và không có delta");
});

describe("spokenDuration", () => {
  it.todo("45 → '45 phút', 65 → '1 giờ 5 phút', 120 → '2 giờ'");
});

describe("formatActivityMeta và spokenActivity", () => {
  it.todo("buổi không tên → '06:10 · 45p'; có tên → '<loại> · 06:10 · 45p'");
  it.todo("Strain 11,4 → câu 'Chạy bộ, bắt đầu 06:10, 45 phút, Strain 11,4.'; strain null → 'chưa có điểm Strain'");
});

describe("describeMetricTile: Căng thẳng, Calo, Nhịp tim trong ngày", () => {
  it("Căng thẳng 39 mức stressful: số, không đơn vị, dòng phụ là nhãn tiếng Việt, không có so với nền", () => {
    expect(describeMetricTile(tile({ key: "stress", unit: "level", value: 39, qualifier: "stressful" }))).toEqual({
      label: "Căng thẳng",
      value: "39",
      unit: undefined,
      delta: null,
      detail: "Căng thẳng",
    });
  });

  it("Calo 2.410 kcal, dòng phụ là calo vận động", () => {
    expect(describeMetricTile(tile({ key: "calories", unit: "kcal", value: 2410, secondaryValue: 640 }))).toEqual({
      label: "Calo",
      value: "2.410",
      unit: "kcal",
      delta: null,
      detail: "Vận động 640 kcal",
    });
  });

  it("calo vận động 0 vẫn là số đo thật", () => {
    expect(describeMetricTile(tile({ key: "calories", unit: "kcal", value: 1800, secondaryValue: 0 })).detail).toBe("Vận động 0 kcal");
  });

  it("Nhịp tim trong ngày là khoảng thấp nhất–cao nhất với gạch en", () => {
    expect(describeMetricTile(tile({ key: "heart_rate", unit: "bpm", value: 49, secondaryValue: 156 }))).toEqual({
      label: "Nhịp tim trong ngày",
      value: "49–156",
      unit: "bpm",
      delta: null,
      detail: null,
    });
  });

  it("thiếu số: value null và không có dòng phụ", () => {
    expect(describeMetricTile(tile({ key: "calories", unit: "kcal", secondaryValue: 5 }))).toMatchObject({ value: null, detail: null });
    expect(describeMetricTile(tile({ key: "stress", unit: "level", qualifier: "balanced" }))).toMatchObject({ value: null, detail: null });
    expect(describeMetricTile(tile({ key: "heart_rate", unit: "bpm", value: 49 }))).toMatchObject({ value: null });
  });

  it("bốn ô cũ vẫn có delta và không có dòng phụ", () => {
    expect(describeMetricTile(tile({ key: "hrv_night", unit: "ms", value: 58, deltaFromBaseline: 4 }))).toMatchObject({
      value: "58",
      unit: "ms",
      delta: "+4 ms so với nền",
      detail: null,
    });
  });
});

describe("stressQualifierLabel", () => {
  it.each([
    ["calm", "Thư giãn"],
    ["balanced", "Cân bằng"],
    ["stressful", "Căng thẳng"],
    ["very_stressful", "Rất căng thẳng"],
    ["calm_awake", "Thư giãn"],
    ["balanced_awake", "Cân bằng"],
    ["very_stressful_awake", "Rất căng thẳng"],
  ])("%s → %s", (code, label) => {
    expect(stressQualifierLabel(code)).toBe(label);
  });

  it("mã lạ, unknown hoặc null thì không có nhãn", () => {
    expect(stressQualifierLabel("unknown")).toBeNull();
    expect(stressQualifierLabel("whatever")).toBeNull();
    expect(stressQualifierLabel(null)).toBeNull();
  });
});

describe("describeMetricTile: VO2 max và Tuổi thể lực", () => {
  it("VO2 max một chữ số thập phân, đơn vị ml/kg/ph, không dòng phụ khi đo đúng ngày xem", () => {
    expect(describeMetricTile(tile({ key: "vo2max", unit: "ml_kg_min", value: 53.1 }))).toEqual({
      label: "VO2 max",
      value: "53,1",
      unit: "ml/kg/ph",
      delta: null,
      detail: null,
    });
  });

  it("VO2 max đo ngày khác: dòng phụ Cập nhật dd/mm, không so với nền", () => {
    expect(describeMetricTile(tile({ key: "vo2max", unit: "ml_kg_min", value: 53.1, asOfDate: "2026-12-08" }))).toMatchObject({
      detail: "Cập nhật 08/12",
      delta: null,
    });
  });

  it("Tuổi thể lực kèm tuổi thật, thêm ngày tính khi khác ngày xem", () => {
    expect(describeMetricTile(tile({ key: "fitness_age", unit: "years", value: 34, secondaryValue: 39 }))).toEqual({
      label: "Tuổi thể lực",
      value: "34",
      unit: "tuổi",
      delta: null,
      detail: "Tuổi thật 39",
    });
    expect(
      describeMetricTile(tile({ key: "fitness_age", unit: "years", value: 34, secondaryValue: 39, asOfDate: "2026-11-29" })).detail,
    ).toBe("Tuổi thật 39 · cập nhật 29/11");
  });

  it("thiếu số: value null và không có dòng phụ dù còn tuổi thật hay ngày", () => {
    expect(describeMetricTile(tile({ key: "vo2max", unit: "ml_kg_min", asOfDate: "2026-12-08" }))).toMatchObject({ value: null, detail: null });
    expect(describeMetricTile(tile({ key: "fitness_age", unit: "years", secondaryValue: 39 }))).toMatchObject({ value: null, detail: null });
  });

  it("thiếu tuổi thật: chỉ còn ngày tính; ngày sai dạng bị bỏ", () => {
    expect(describeMetricTile(tile({ key: "fitness_age", unit: "years", value: 34, asOfDate: "2026-11-29" })).detail).toBe("cập nhật 29/11");
    expect(describeMetricTile(tile({ key: "vo2max", unit: "ml_kg_min", value: 53, asOfDate: "29/11" })).detail).toBeNull();
  });
});
