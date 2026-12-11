import { describe, it } from "vitest";

describe("parseScoreSample", () => {
  it.todo("'thap', 'dang-hoc', 'tin-cay-thap', 'thieu-hrv', 'tran-an-toan', 'du' trả đúng tên mẫu");
  it.todo("ca lỗi: undefined, chuỗi rỗng, 'THAP' viết hoa, 'khong-co' về mẫu mặc định 'du'");
  it.todo("ca lỗi: query lặp '?mau=thap&mau=dang-hoc' (mảng) về mẫu mặc định, không ném lỗi");
  it.todo("ca lỗi: tên thuộc tính của Object như 'toString', '__proto__' không được coi là mẫu");
});

describe("SCORE_SAMPLES", () => {
  it.todo("mọi mẫu qua ScoreDaySchema.parse");
  it.todo("mẫu 'thieu-hrv' theo Spec §3.1: Hồi phục value null, band null, components rỗng, cờ missing_hrv");
});

describe("readScoreSample", () => {
  it.todo("không có ?mau= (undefined) trả undefined để trang gọi GET /api/scores/:date");
  it.todo("?mau=thap trả 'thap'; ?mau= rỗng, 'khong-co' hoặc lặp '?mau=thap&mau=du' trả mẫu mặc định 'du', không gọi API");
});
