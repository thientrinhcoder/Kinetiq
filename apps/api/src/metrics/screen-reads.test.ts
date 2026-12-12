import { describe, it } from "vitest";

describe("đọc dòng theo ngày", () => {
  it.todo("readDailyRow, readSleepRow, readCycleRow trả dòng của đúng ngày và người dùng, không có thì null");
  it.todo("readLatestFitness lấy VO2 max và tuổi thể lực mới nhất không sau ngày xem, mỗi cột riêng");
  it.todo("readLatestBody lấy cân nặng mới nhất không sau ngày xem");
});

describe("chuỗi trong ngày", () => {
  it.todo("readDaySeries trả Map theo kind cho các kind được hỏi");
  it.todo("readHrSeries trả [epochMs, bpm] trong ngày lịch giờ Việt Nam 00:00–24:00");
  it.todo("readActivityZones trả vùng nhịp tim theo mã hoạt động");
});
