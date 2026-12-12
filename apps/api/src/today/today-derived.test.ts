import { describe, it } from "vitest";

describe("buildTodayEnergy", () => {
  it.todo("hôm nay: current là số hiện tại của mẫu gần nhất, band xếp trên số làm tròn");
  it.todo("ngày đã qua: current là atBed (số cuối ngày), không phải số hiện tại của chuỗi");
  it.todo("ngày đã qua chưa có atBed: dùng số mẫu cuối cùng thay vì trả null");
  it.todo("biên: current 25,4 là dải depleted, 25,5 làm tròn 26 là dải low");
  it.todo("không có current: trả null, không bịa 0");
  it.todo("thiếu tổng nạp hoặc rút: trả null");
  it.todo("atWake null khi đêm qua không có giấc ngủ chính, các số còn lại vẫn trả");
  it.todo("hiệu chỉnh ngày 1, 2, 3 là calibrating, ngày 4 là ready, chép nguyên từ dòng đã lưu");
  it.todo("vendorBodyBattery null khi ngày không có Body Battery của Garmin");
  it.todo("updatedAt chép từ dòng đã lưu, không phải giờ gọi");
});

describe("buildStressYesterday", () => {
  it.todo("hôm qua có số: avg, band, lowWear chép từ dòng đã lưu");
  it.todo("hôm qua không có mẫu nhịp tim nào: avg null nên trả null");
  it.todo("hôm qua phủ dưới 60% giờ thức: lowWear true");
  it.todo("không có dòng Căng thẳng hôm qua: null");
});

describe("readStressEnergy", () => {
  it.todo("stressDays chỉ gồm các ngày trước date trong 35 ngày, bỏ ngày không có avg và bỏ chính date");
  it.todo("energyDay chỉ là dòng Năng lượng của đúng date");
  it.todo("người chưa có dòng derived_days nào: stressDays rỗng, energyDay, energy, stressYesterday đều null");
  it.todo("dòng không qua schema bị bỏ, không làm hỏng cả phản hồi");
  it.todo("hai người dùng: người A không thấy Căng thẳng, Năng lượng của người B");
  it.todo("hôm nay giờ Việt Nam được tính theo now truyền vào, kể cả sau 17:00 UTC");
});
