import { describe, it } from "vitest";

describe("buildRecommendInput", () => {
  it.todo("ca thường: Hồi phục 72,4 giữ nguyên số thực, dải green theo số làm tròn 72");
  it.todo("biên: Hồi phục 66,5 làm tròn 67 nên dải green; 66,4 làm tròn 66 nên dải yellow");
  it.todo("Hồi phục null (đang học hoặc thiếu HRV): recovery null, hrvZ null");
  it.todo("hrvZ lấy từ thành phần 'hrv' đã lưu của dòng Hồi phục");
  it.todo("recentReadings đủ 3 ngày, cũ trước; ngày thiếu số đo có giá trị null, không bỏ ngày");
  it.todo("HRV bị loại khi giấc ngủ chính dưới 180 phút (validateDay), nên không vào chuỗi cảnh báo");
  it.todo("nền chỉ dùng 28 ngày trước ngày xem, không gồm ngày xem; dưới 7 ngày là giai đoạn learning");
  it.todo("illnessSigns true khi từ 2 dấu hiệu cùng ngày (HRV thấp và nhịp nghỉ cao), false khi chỉ 1");
  it.todo("strainLast7Days đủ 7 phần tử, ngày không có điểm Strain là null, Strain làm tròn một chữ số");
  it.todo("load và target lấy từ dòng Strain của ngày xem");
  it.todo("ngày chưa có dòng Strain nhưng có Hồi phục: target tính lại bằng targetStrain, load null");
  it.todo("không có dòng Giấc ngủ: nhu cầu, nợ, độ đều, giờ đi ngủ đều null (không phải 0)");
  it.todo("cân nặng null khi hồ sơ chưa có; giờ vận động = tổng phút hoạt động / 60");
  it.todo("cùng dữ liệu hai lần gọi cho cùng đầu vào (xác định)");
  it.todo("stressDays và energyToday được chuyển nguyên cho recommend(), không đổi thứ tự");
  it.todo("không có Căng thẳng và Năng lượng: stressDays rỗng, energyToday null (luật §10.6 bị bỏ kèm lý do)");
});
