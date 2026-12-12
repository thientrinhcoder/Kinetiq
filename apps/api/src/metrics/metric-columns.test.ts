import { describe, it } from "vitest";

describe("roundForCode", () => {
  it.todo("hrv.night_avg (định dạng ms) 61.84 làm tròn còn 61.8");
  it.todo("activity_day.steps 4515.6 làm tròn còn 4516; load.acwr 0.684 làm tròn còn 0.68");
});

describe("convertColumnValue và valuesFromRow", () => {
  it.todo("cột giây có secToMin: 3000 giây thành 50 phút");
  it.todo("cột null trả status no_data, không bao giờ trả 0");
  it.todo("cửa sổ giờ ngủ 1335/1395 giữ nguyên phút từ 00:00 ngày xem (đêm của ngày D)");
  it.todo("cửa sổ nhịp sinh học 1360/400: đầu cửa sổ sau 12:00 thành -80 (đêm trước ngày D)");
  it.todo("cột văn bản (text) trả text, không ép số");
});

describe("readEverSeen và applyNeverSeen", () => {
  it.todo("một truy vấn bool_or cho mọi cột của bảng, alias c0…cN");
  it.todo("mã nguồn G chưa từng có giá trị khi người dùng đã có dữ liệu thành unsupported");
  it.todo("mã có lịch sử nhưng ngày xem trống giữ no_data");
  it.todo("người dùng chưa có dữ liệu nào: mọi mã là no_data, không ép unsupported");
  it.todo("mã tính toán (T) không bao giờ bị ép unsupported");
});
