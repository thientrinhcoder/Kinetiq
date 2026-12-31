import { describe, it } from "vitest";

describe("MetricScreenPipe", () => {
  it.todo("nhận sleep, strain, recovery, stress, fitness, body");
  it.todo("lỗi: màn 'vitals' ném 400 VALIDATION_FAILED path 'screen'");
});

describe("MetricDatePipe", () => {
  it.todo("bỏ trống: hôm nay giờ Việt Nam (12/12/2026)");
  it.todo("lỗi: ngày mai ném 400 'Không xem được ngày trong tương lai.'");
  it.todo("lỗi: '2026-02-30' và chuỗi rỗng ném 400 câu lỗi dạng YYYY-MM-DD");
});

describe("TrendQueryPipe", () => {
  it.todo("metric=hrv.night_avg&range=30 trả end là hôm nay");
  it.todo("lỗi: thiếu metric, metric ngoài danh mục, metric không có xu hướng đều 400 path 'metric'");
  it.todo("lỗi: range 14 hoặc 'abc' ném 400 'Khoảng xu hướng phải là 7, 30 hoặc 90 ngày.'");
  it.todo("lỗi: end ở tương lai ném 400 path 'end'");
  it.todo("nhiều lỗi cùng lúc gom vào một phản hồi 400");
});

describe("TrendQueryPipe: khoảng dài", () => {
  it.todo("range=365 và range=all được nhận; range=14 trả lỗi ở path range");
  it.todo("bucket=week được nhận; bucket=quy trả lỗi ở path bucket; bỏ trống thì không có trường bucket");
});
