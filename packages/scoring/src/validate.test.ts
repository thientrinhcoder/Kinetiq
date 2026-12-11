import { describe, it } from "vitest";

describe("validateDay (Spec §3.1, §3.2.1)", () => {
  // Thường
  it.todo("giấc ngủ chính 432 phút, HRV 58 ms, nhịp nghỉ 54, nhịp thở 14,5: mọi giá trị giữ nguyên, không cờ, tính được Hồi phục");
  it.todo("giá trị vào nền: lnHrv = ln(58), nhịp nghỉ 54, nhịp thở 14,5");

  // Biên
  it.todo("giấc ngủ chính đúng 180 phút là hợp lệ; 179 phút không hợp lệ, cờ main_sleep_too_short và missing_hrv");
  it.todo("giấc ngủ chính 160 phút (02:30–05:20) có HRV 61 ms: HRV bị bỏ, không tính Hồi phục, Giấc ngủ vẫn tính");
  it.todo("HRV 10 và 250 ms hợp lệ; 9,9 và 250,1 ms bị bỏ, cờ missing_hrv");
  it.todo("nhịp nghỉ 30 và 110 hợp lệ; 29 và 111 bị bỏ, cờ rhr_component_skipped, Hồi phục vẫn tính");
  it.todo("nhịp thở 8 và 30 hợp lệ; 7,9 và 30,1 bị bỏ, cờ respiration_component_skipped");
  it.todo("mẫu nhịp tim 30 và 230 giữ; 29 và 231 bỏ, droppedHrSamples đếm đúng");
  it.todo("độ phủ đeo đúng 60% không gắn cờ; 59% gắn low_wear_coverage, Strain vẫn tính");
  it.todo("khoảng hở giữa hai mẫu dài hơn 5 phút chỉ phủ 5 phút");
  it.todo("không có giấc ngủ chính: missing_hrv, không có main_sleep_too_short; nhịp nghỉ hợp lệ vẫn vào nền");
  it.todo("giấc ngủ chính < 180 phút: nhịp thở không vào nền, nhịp nghỉ hợp lệ vẫn vào nền");
  it.todo("ngày ốm: giá trị hiển thị giữ nguyên nhưng không chỉ số nào vào nền");
  it.todo("không truyền awakeWindow: wearCoverage null, không xét cờ độ phủ");

  // Lỗi
  it.todo("giá trị NaN hoặc vô hạn coi như không hợp lệ, không ném lỗi");
  it.todo("mẫu nhịp tim có ts không hợp lệ bị bỏ");
  it.todo("cửa sổ thức rỗng hoặc ngược (end ≤ start): wearCoverage null");
});
