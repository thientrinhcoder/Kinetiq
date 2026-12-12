import { describe, it } from "vitest";

describe("derived: Căng thẳng tự tính", () => {
  it.todo("StressDay có avg, max, sleepAvg 0–100, thời gian theo rest, low, medium, high, activity, unmeasured tính giây");
  it.todo("stressBandOf: 25 là rest, 26 là low, 50 là low, 51 là medium, 75 là medium, 76 là high");
  it.todo("biên: stressBandOf xếp trên số đã làm tròn: 25,4 là rest, 25,5 là low");
  it.todo("biên: coveragePct 59,9 thì lowWear true ('Thiếu dữ liệu đeo'); 60 thì lowWear false");
  it.todo("biên: ngày không có mẫu nào có avg, max, band null, series rỗng");
  it.todo("gaps phân biệt activity, unmeasured, sleep để tô khác màu bốn dải");
  it.todo("lỗi: band lệch dải của avg, lowWear lệch coveragePct, giây âm hoặc lẻ bị từ chối");
  it.todo("lỗi: gaps chồng nhau, chưa sắp, hoặc startMin không nhỏ hơn endMin bị từ chối");
});

describe("derived: Năng lượng tự tính", () => {
  it.todo("EnergyDay theo test vector Spec §17.3: atWake 93,9, atBed 29,1, min 27,9, charged 65,1, drained 66,0, band low");
  it.todo("energyBandOf: 76 là full (Dồi dào), 51 là good (Ổn), 26 là low (Đang cạn), 25 là depleted (Cần nghỉ)");
  it.todo("calibration calibrating khi dưới 3 ngày ('Đang hiệu chỉnh'), ready từ ngày thứ 3");
  it.todo("biên: mức 5 và 100 được nhận; ngày chưa có dữ liệu có mọi số null, band null");
  it.todo("lỗi: mức dưới 5 hoặc trên 100, charged hoặc drained âm bị từ chối");
  it.todo("lỗi: band lệch dải của current, min lớn hơn current, calibration ready khi chưa đủ 3 ngày bị từ chối");
  it.todo("lỗi: updatedAt thiếu độ lệch múi giờ, algoVersion không theo dạng x.y.z bị từ chối");
});
