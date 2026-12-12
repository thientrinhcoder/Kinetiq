import { describe, it } from "vitest";

describe("formatDistance (đầu vào là mét)", () => {
  it.todo("5240 mét hiển thị '5,2 km'");
  it.todo("7420 mét hiển thị '7,4 km'; 2310 mét hiển thị '2,3 km'");
  it.todo("0 mét hiển thị '0,0 km'");
  it.todo("làm tròn nửa lên: 5250 mét hiển thị '5,3 km'");
  it.todo("số âm, NaN, null hoặc undefined hiển thị '—'");
});

describe("formatPace (đầu vào là m/s)", () => {
  it.todo("3,01 m/s hiển thị '5:32/km'");
  it.todo("giây một chữ số được thêm số 0: 3,2 m/s hiển thị '5:13/km'");
  it.todo("làm tròn giây đẩy sang phút mới không ra ':60': tốc độ cho 359,6 giây mỗi km hiển thị '6:00/km'");
  it.todo("đi bộ chậm 1,46 m/s hiển thị '11:25/km', phút hai chữ số không thêm số 0 đầu");
  it.todo("0, số âm, NaN hoặc null hiển thị '—' (không chia cho 0)");
});

describe("paceSecondsPerKm", () => {
  it.todo("3,01 m/s cho 332 giây");
  it.todo("tốc độ không dương hoặc không hợp lệ cho null");
});
