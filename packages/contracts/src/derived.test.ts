import { describe, it } from "vitest";

describe("derived: Căng thẳng tự tính", () => {
  it.todo("StressDay có avg, max, sleepAvg 0–100, thời gian theo rest, low, medium, high, activity, unmeasured tính giây");
  it.todo("tổng thời lượng theo dải bằng số mẫu của chuỗi × 120 giây; unmeasured khớp khoảng gaps unmeasured");
  it.todo("stressBandOf: 25 là rest, 26 là low, 50 là low, 51 là medium, 75 là medium, 76 là high");
  it.todo("biên: stressBandOf xếp trên số đã làm tròn: 25,4 là rest, 25,5 là low");
  it.todo("biên: coveragePct 59,9 thì lowWear true ('Thiếu dữ liệu đeo'); 60 thì lowWear false");
  it.todo("biên: mọi durations bằng 0 (chưa có giờ thức) với coveragePct 0 thì lowWear false hợp lệ, lowWear true bị từ chối");
  it.todo("biên: ngày không có mẫu nào có avg, max, band null, series rỗng");
  it.todo("gaps phân biệt activity, unmeasured, sleep để tô khác màu bốn dải");
  it.todo("lỗi: band lệch dải của avg, lowWear lệch coveragePct, giây âm hoặc lẻ bị từ chối");
  it.todo("lỗi: gaps chồng nhau, chưa sắp, hoặc startMin không nhỏ hơn endMin bị từ chối");
  it.todo("lỗi: chuỗi S(t) có điểm 250 hoặc −9 bị từ chối (dải 0–100 như số tổng hợp)");
  it.todo("lỗi: max nhỏ hơn avg (ví dụ max 1, avg 34,2) bị từ chối");
  it.todo("lỗi: chuỗi có phút lẻ 1015,25 hoặc phút trùng bị từ chối, phải qua normalizeIntradaySeries trước");
});

describe("derived: Năng lượng tự tính", () => {
  it.todo("EnergyDay theo test vector Spec §17.3: atWake 93,9, atBed 29,1, min 27,9, charged 65,1, drained 66,0, band low");
  it.todo("energyBandOf: 76 là full (Dồi dào), 51 là good (Ổn), 26 là low (Đang cạn), 25 là depleted (Cần nghỉ)");
  it.todo("energyCalibrationForDay: ngày 1, 2, 3 là calibrating ('Đang hiệu chỉnh', daysCollected 0, 1, 2), ngày 4 là ready (3)");
  it.todo("lỗi: energyCalibrationForDay(0), (−1), (2,5) ném RangeError");
  it.todo("cửa sổ Năng lượng: chuỗi test vector từ phút −60 (đi ngủ 23:00 đêm trước) tới 1380 (đi ngủ 23:00 đêm nay), charged 65,1 gồm 63,9 nạp của giấc đêm trước");
  it.todo("biên: thiếu dòng ngủ thì ranh giới cửa sổ là 04:00 (phút 240 của ngày D, 1680 cho D+1)");
  it.todo("biên: mức 5 và 100 được nhận; ngày chưa có dữ liệu có mọi số null, band null");
  it.todo("lỗi: mức dưới 5 hoặc trên 100, charged hoặc drained âm bị từ chối");
  it.todo("lỗi: band lệch dải của current, min lớn hơn current, calibration ready khi chưa đủ 3 ngày bị từ chối");
  it.todo("lỗi: ready với daysCollected 2 (ngày thứ 3) bị từ chối; calibrating với daysCollected 3 bị từ chối");
  it.todo("lỗi: chuỗi E(t) có điểm 0 hoặc 140 bị từ chối (dải 5–100)");
  it.todo("lỗi: gaps loại activity hoặc sleep bị từ chối, Năng lượng chỉ có khoảng unmeasured");
  it.todo("lỗi: current null mà min có số (30) bị từ chối");
  it.todo("lỗi: updatedAt thiếu độ lệch múi giờ, algoVersion không theo dạng x.y.z bị từ chối");
});
