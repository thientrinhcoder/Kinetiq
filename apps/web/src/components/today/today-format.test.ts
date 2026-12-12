import { describe, it } from "vitest";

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
