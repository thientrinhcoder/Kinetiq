import { describe, it } from "vitest";

describe("minutesFromVnMidnight", () => {
  it.todo("'2026-12-01T06:12:00+07:00' với ngày 2026-12-01 cho 372");
  it.todo("mốc tối hôm trước '2026-11-30T23:30:00+07:00' cho −30");
  it.todo("mốc viết theo UTC '2026-11-30T23:12:00Z' quy về giờ Việt Nam, cho 372");
  it.todo("mốc hoặc ngày hỏng cho null, không ném lỗi");
});

describe("activityMinuteRanges", () => {
  it.todo("buổi chạy 06:12 dài 42 phút cho khoảng 372–414");
  it.todo("bỏ hoạt động thời lượng 0 hoặc startAt hỏng");
  it.todo("giữ thứ tự đầu vào, không gộp khoảng chồng nhau (gộp là việc của trục)");
});

describe("sleepMinuteRange", () => {
  it.todo("sleepScreenFullFixture cho 23:30–06:10, tức −30 tới 370");
  it.todo("thiếu sleep.start hoặc sleep.end (no_data) cho null");
  it.todo("end không sau start cho null");
});

describe("vnNow", () => {
  it.todo("17:28 giờ Việt Nam ngày 12/12/2026 cho date 2026-12-12, minute 1048");
  it.todo("23:30 UTC ngày 11/12/2026 đã là 06:30 ngày 12/12 giờ Việt Nam");
});
