import { describe, it } from "vitest";

describe("buildAlertBlock", () => {
  it.todo("không có cảnh báo → null");
  it.todo("hrv_low_streak [58,52,49] ms không baseline → '58 → 52 → 49 ms.' và không có 'dưới nền'");
  it.todo("hrv_low_streak có baseline 61 → thêm ', dưới nền 61 ms của bạn.'; câu đọc 'dưới nền 61'");
  it.todo("rhr_high_streak → 'nền 52 bpm'; resp_high → '16,9 → 17,2 lần/phút, nền 15,1.'");
  it.todo("illness → mức Cảnh báo, tiêu đề 'Cảnh báo: có dấu hiệu sắp ốm', không có câu nên đi khám");
  it.todo("nhiều cảnh báo → một khối, tiêu đề theo ốm, HRV, nhịp nghỉ, nhịp thở; dòng còn lại mở đầu bằng tên");
  it.todo("alertBaseline: trường baseline không phải số hoặc không có → null");
});
