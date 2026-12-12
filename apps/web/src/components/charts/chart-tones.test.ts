import { describe, it } from "vitest";

describe("trendBandFor", () => {
  it.todo("stress.self_avg 34 cho chip 'Thấp' màu stress-low; 80 cho 'Cao'");
  it.todo("energy.self_wake, self_bed, self_min cho dải Năng lượng: 29 là 'Đang cạn'");
  it.todo("energy.self_charged, self_drained là lượng nạp, tiêu nên không có dải");
  it.todo("giá trị null hoặc mã khác (hrv.night_avg) trả null");
});

describe("trendToneFor", () => {
  it.todo("recovery.score theo màu dải Hồi phục; null là text");
  it.todo("mã ngủ là sleep, strain.day và load.* là strain, stress.avg và energy.vendor_* là subtle");
  it.todo("màu cột và chip của cùng giá trị luôn trùng nhau");
});
