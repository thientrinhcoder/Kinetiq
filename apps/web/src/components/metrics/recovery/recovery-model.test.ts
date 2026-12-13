import { describe, it } from "vitest";

describe("recoveryScoreState", () => {
  it.todo("đang học nền (stage learning) trả learning 5/14 dù điểm có hay không");
  it.todo("nền 7–13 ngày trả provisional kèm số ngày");
  it.todo("đủ nền và có điểm trả full");
  it.todo("đủ nền nhưng điểm no_data trả unscored không lý do, vòng hiện —");
});

describe("buildAlertCard", () => {
  it.todo("hrv_low_streak: tiêu đề 'HRV thấp hơn mức nền', mô tả 'HRV của bạn thấp hơn mức nền 3 ngày liên tiếp (29/11–01/12).' với ngày đầu = ngày xem − (độ dài chuỗi − 1)");
  it.todo("hrv_low_streak qua tháng và qua năm: ngày đầu 30/12 khi xem 01/01");
  it.todo("rhr_high_streak: n = làm tròn (nhỏ nhất của chuỗi − nền), viết '+5 bpm'; thiếu nền thì bỏ phần '+n bpm', không bịa số");
  it.todo("resp_high: 'Nhịp thở khi ngủ cao hơn mức nền 2 đêm liên tiếp.' và chuỗi số một chữ số thập phân 'nhịp thở/phút'");
  it.todo("illness xem hôm nay: 'Hôm nay có 3 chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.'");
  it.todo("illness xem ngày khác: 'Ngày 09/12 có 3 chỉ số cùng lệch khỏi mức nền.'");
  it.todo("illness thiếu signCount (phản hồi cũ): 'có nhiều chỉ số', không in undefined hay NaN");
  it.todo("chuỗi số '53 → 51 → 49 ms · nền 58 ms'; không có dòng này với illness hoặc chuỗi rỗng");
  it.todo("mức không chỉ bằng màu: illness có chữ 'Cảnh báo:', ba mã còn lại 'Lưu ý:'");
  it.todo("không chữ nào có 'khám', 'bác sĩ', 'bệnh', 'ốm', 'sốt' trong mọi lời cảnh báo");
});

describe("buildAlertCards", () => {
  it.todo("giữ đúng thứ tự API, không sắp lại; mảng rỗng trả mảng rỗng");
});

describe("nightWindow", () => {
  it.todo("lấy từ mẫu đầu tới mẫu cuối có số, âm là tối hôm trước: -30 tới 370 là 23:30–06:10");
  it.todo("chuỗi không mẫu nào có số, hoặc chỉ một mẫu, trả null");
});
