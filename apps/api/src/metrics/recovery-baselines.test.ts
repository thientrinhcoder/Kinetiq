import { describe, it } from "vitest";

describe("readDeviationInputs", () => {
  it.todo("đọc HRV, nhịp nghỉ, nhịp thở, thời gian ngủ từ 28 ngày trước from đến to, qua validateDay");
  it.todo("ngày thiếu số đo là null, không phải 0");
});

describe("bandsOf và toMetricBaseline", () => {
  it.todo("mức nền HRV 54,3 ± 5,72 ms trả low 48,87, high 60,32, làm tròn 2 chữ số");
  it.todo("chưa đủ ngày để tính mức nền: band là null");
});

describe("alertMessage", () => {
  it.todo("HRV thấp 3 ngày liên tiếp: câu có khoảng (17/11–19/11/2026)");
  it.todo("nhịp nghỉ cao: câu có +n bpm, n = làm tròn(min chuỗi − mức nền)");
  it.todo("nhịp thở khi ngủ cao: câu cố định theo mẫu");
  it.todo("illness ngày xem là hôm nay: 'Hôm nay có 3 chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.'");
  it.todo("illness ngày khác: 'Ngày 09/12 có 3 chỉ số cùng lệch khỏi mức nền.'");
});

describe("readRecoveryDeviation", () => {
  it.todo("lịch sử 90 ngày từ to−89 đến to, sự kiện mới nhất trước, kèm câu ghi chú không phải chẩn đoán");
  it.todo("chỉ một đêm lệch: không có cảnh báo nào");
  it.todo("HRV thấp 3 đêm liên tiếp: có cảnh báo hrv_low_streak ở đêm thứ ba");
  it.todo("cảnh báo illness có signCount 2–4; cảnh báo khác không có signCount");
});

describe("readBandsAt", () => {
  it.todo("trả band của HRV, nhịp nghỉ, nhịp thở tại ngày kết thúc xu hướng");
});
