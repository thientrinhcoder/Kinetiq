import { describe, it } from "vitest";

describe("todayInVietnam", () => {
  it.todo("23:30 UTC ngày 10/12/2026 là ngày 11/12/2026 giờ Việt Nam");
  it.todo("biên: 16:59:59 UTC vẫn là ngày cũ, 17:00:00 UTC sang ngày mới giờ Việt Nam");
  it.todo("biên: qua giao thừa 31/12/2026 17:00 UTC trả 2027-01-01");
});

describe("shiftDate và lastDays", () => {
  it.todo("shiftDate('2026-12-11', -28) trả 2026-11-13");
  it.todo("biên: lùi qua tháng 2 năm nhuận (2028-03-01 lùi 1 ngày trả 2028-02-29)");
  it.todo("lastDays('2026-12-11', 3) trả ['2026-12-09', '2026-12-10', '2026-12-11'], cũ trước");
});

describe("TodayDatePipe", () => {
  it.todo("bỏ trống query date: trả hôm nay giờ Việt Nam (11/12/2026)");
  it.todo("date 2026-12-10: trả nguyên giá trị");
  it.todo("biên: date đúng hôm nay giờ Việt Nam được nhận, kể cả khi còn là ngày hôm qua theo UTC");
  it.todo("lỗi: date 2026-12-12 (ngày mai) ném 400 VALIDATION_FAILED, details[0].path 'date', câu 'Không xem được ngày trong tương lai.'");
  it.todo("lỗi: date '11/12/2026', '2026-13-01', '2026-02-30', 'hôm nay' ném 400 với câu lỗi dạng YYYY-MM-DD của ScoreDatePipe");
  it.todo("lỗi: date rỗng (?date=) là sai dạng, không rơi về hôm nay");
});
