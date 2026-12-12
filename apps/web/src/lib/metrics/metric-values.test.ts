import { describe, it } from "vitest";

describe("findMetric", () => {
  it.todo("trả đúng phần tử theo mã; mã vắng trả undefined");
});

describe("metricStatus", () => {
  it.todo("mã unsupported của danh mục luôn unsupported dù phản hồi ghi gì");
  it.todo("mã vắng trong phản hồi coi là no_data, không bịa số");
});

describe("metricNumber", () => {
  it.todo("ok có value hữu hạn trả số");
  it.todo("no_data, unsupported, value null hoặc NaN trả null, không bao giờ 0");
});

describe("displayMetric", () => {
  it.todo("số theo danh mục: 58 ms, 54 nhịp/phút, 8.432 bước, 6,1 km, 612 kcal, 34p, 24,6%");
  it.todo("khoảng Garmin hiện 48–63 ms bằng gạch en");
  it.todo("nhãn Garmin dịch: BALANCED thành Cân bằng, giá trị lạ thành Chưa có bản dịch");
  it.todo("no_data và unsupported trả —, giữ status để nơi gọi chọn lời");
  it.todo("ok nhưng value null (dữ liệu hỏng) hạ về no_data");
});

describe("baselineDelta và baselineDeltaText", () => {
  it.todo("giá trị trừ baseline.mean: 58 với tâm 54 là +4 ms so với nền");
  it.todo("dấu trừ U+2212 cho chênh âm: −2 nhịp/phút so với nền");
  it.todo("thiếu nền (đang học) hoặc thiếu số trả null, không dòng so với nền");
  it.todo("dùng baseline truyền riêng khi mã không mang nền");
  it.todo("chênh làm tròn về 0 không có dấu: 0 ms so với nền");
});
