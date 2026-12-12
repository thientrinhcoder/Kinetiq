import { describe, it } from "vitest";

describe("derivedDayFrom", () => {
  it.todo("dòng stress ghép { ...summary, calibration, series } qua StressDaySchema thành StressDay");
  it.todo("dòng energy ghép lại qua EnergyDaySchema; cột carry không lọt vào EnergyDay");
  it.todo("lỗi: summary không phải object, band lệch avg hoặc kind lạ trả null, không ném");
});

describe("readDerivedDays", () => {
  it.todo("trả stress và energy theo ngày trong khoảng from–to của chính người dùng, đọc qua RLS");
  it.todo("cùng ngày có hai phiên bản công thức: lấy phiên bản hiện hành, không có thì phiên bản mới nhất");
  it.todo("ngày chưa tính không có trong Map; màn Căng thẳng hiện stressDay null và mã tự tính no_data");
  it.todo("dòng hỏng bị bỏ và ghi log cảnh báo không kèm số đo; các ngày khác vẫn trả");
});

describe("readStressSummaries", () => {
  it.todo("chỉ đọc avg và durations của dòng stress trong khoảng, cũ trước, không đọc series");
  it.todo("cùng ngày hai phiên bản công thức: lấy phiên bản hiện hành, không có thì mới nhất");
  it.todo("lỗi: avg ngoài 0–100 hoặc durations thiếu dải bị bỏ, không ném");
});
