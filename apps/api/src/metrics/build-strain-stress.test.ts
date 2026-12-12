import { describe, it } from "vitest";

describe("sumZones", () => {
  it.todo("cộng phút từng vùng của các buổi; mọi buổi thiếu vùng trả null");
});

describe("buildStrainScreen", () => {
  it.todo("strain.day và khoảng mục tiêu 14,1–17,1 từ điểm đã lưu");
  it.todo("load.chronic và load.acwr là no_data khi chưa đủ 28 ngày dữ liệu; load.acute luôn hiện");
  it.todo("danh sách buổi tập của ngày sinh lý kèm Strain từng buổi");
  it.todo("hr.series là chuỗi nhịp tim của ngày theo phút");
});

describe("bodyBatteryEvents", () => {
  it.todo("sự kiện có startAt ISO và durationSec thành phút bắt đầu và thời lượng");
  it.todo("sự kiện sai dạng bị bỏ");
});

describe("buildStressScreen", () => {
  it.todo("chỉ số căng thẳng của Garmin từ daily_metrics");
  it.todo("mã tự tính stress.self_* và energy.self_* là no_data khi chưa nối derived_days");
  it.todo("energy.vendor_series là chuỗi Body Battery của ngày");
});
