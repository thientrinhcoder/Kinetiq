import { describe, it } from "vitest";

describe("baselineMean", () => {
  it.todo("14 ngày có giá trị trong 28 ngày trước: trả trung bình của 14 ngày đó");
  it.todo("biên: 13 ngày có giá trị trả null, 14 ngày trả số");
  it.todo("không tính chính ngày xem và ngày sau nó; ngày thứ 28 trước ngày xem vẫn tính, ngày thứ 29 thì không");
  it.todo("giá trị null bị bỏ, không tính là 0 (ngày không đo bước không kéo trung bình xuống)");
});

describe("buildMetricTiles", () => {
  it.todo("ca thường: 90 ngày dữ liệu, HRV 58 ms với trung bình 54 trả deltaFromBaseline 4");
  it.todo("đủ bốn ô theo thứ tự hrv_night, resting_hr, sleep_duration, steps với đơn vị ms, bpm, min, steps");
  it.todo("thời gian ngủ đổi giây sang phút làm tròn số nguyên: 25.920 giây là 432 phút");
  it.todo("số bước 8.432 với trung bình 7.900 trả chênh 532");
  it.todo("biên: ngày xem chỉ có 13 ngày trước đó thì deltaFromBaseline là null, value vẫn có");
  it.todo("ngày xem không có số đo: value null và deltaFromBaseline null");
  it.todo("ngày xem có HRV nhưng không có giấc ngủ: ô thời gian ngủ null, ba ô còn lại đủ");
  it.todo("HRV và chênh làm tròn một chữ số, không để lại số thập phân dài");
});
