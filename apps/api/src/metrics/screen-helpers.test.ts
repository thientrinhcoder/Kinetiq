import { describe, it } from "vitest";

describe("seriesInput", () => {
  it.todo("kind chưa từng có khi người dùng có dữ liệu: unsupported");
  it.todo("kind từng có nhưng ngày xem trống: null (no_data)");
  it.todo("điểm epoch được chuẩn hoá về phút từ 00:00 ngày xem");
});

describe("giờ và phút", () => {
  it.todo("clockToMinutes('22:15') trả 1335; chuỗi sai dạng trả null");
  it.todo("minutesFromDayStart của 23:14 ngày 09/12 với ngày xem 10/12 trả -46");
  it.todo("instantAt(ngày, 420) trả 07:00 giờ Việt Nam của ngày đó");
  it.todo("round1(17.54) trả 17.5");
});
