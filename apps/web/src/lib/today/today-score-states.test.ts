import { describe, it } from "vitest";

describe("ringLabel Hồi phục (màu và nhãn)", () => {
  it.todo("0 là 'Cần nghỉ ngơi', màu đỏ");
  it.todo("33 là 'Cần nghỉ ngơi', màu đỏ");
  it.todo("34 là 'Hồi phục vừa', màu vàng");
  it.todo("66 là 'Hồi phục vừa', màu vàng");
  it.todo("67 là 'Hồi phục tốt', màu xanh");
  it.todo("100 là 'Hồi phục tốt', màu xanh");
  it.todo("66,5 làm tròn 67 nên là 'Hồi phục tốt'");
});

describe("ringLabel Giấc ngủ", () => {
  it.todo("69 là 'Thiếu'");
  it.todo("70 là 'Đủ'");
  it.todo("84 là 'Đủ'");
  it.todo("85 là 'Tối ưu'");
});

describe("ringLabel Strain", () => {
  it.todo("5,9 là 'Ít vận động'");
  it.todo("6 là 'Nhẹ'");
  it.todo("9,9 là 'Nhẹ'");
  it.todo("10 là 'Vừa'");
  it.todo("13,9 là 'Vừa'");
  it.todo("14 là 'Cao'");
  it.todo("17,9 là 'Cao'");
  it.todo("18 là 'Rất cao'");
});

describe("ringLabel khi chưa có điểm", () => {
  it.todo("null hoặc undefined trả null, vòng hiện '—'");
});

describe("trạng thái ba vòng từ calibration", () => {
  it.todo("stage learning: Hồi phục 'learning' 5/14, Giấc ngủ và Strain vẫn có điểm");
  it.todo("stage provisional: chỉ Hồi phục có chip 'Tạm tính'");
  it.todo("stage full: không chip");
  it.todo("Hồi phục null ngoài giai đoạn học: '—' không có số");
  it.todo("Hồi phục null kèm cờ missing_hrv: chip 'Thiếu HRV đêm qua' (lời lấy từ UNSCORED_REASON_LABELS của E3)");
  it.todo("cờ main_sleep_too_short hoặc no_main_sleep trên Hồi phục: chip theo lời của E3");
  it.todo("Hồi phục null không có cờ nào: '—' không chip");
  it.todo("cờ low_wear_coverage trên Giấc ngủ hoặc Strain có điểm: chip 'Độ tin cậy thấp' và dòng lý do 'Thiếu dữ liệu đeo'");
  it.todo("cờ activities_only trên Strain: dòng lý do 'Chỉ tính buổi tập'");
  it.todo("cờ ngoài hai nhóm (cap_*, default_profile_used…) không tạo chip trên màn Hôm nay");
  it.todo("stage learning: Hồi phục luôn 'learning', cờ bị bỏ qua");
});
