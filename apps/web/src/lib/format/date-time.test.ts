import { describe, it } from "vitest";

describe("formatTime (giờ Việt Nam, 24 giờ)", () => {
  it.todo("2026-11-14T15:45:00Z hiển thị '22:45'");
  it.todo("giờ một chữ số được thêm số 0: 2026-11-14T00:05:00Z hiển thị '07:05'");
  it.todo("nửa đêm giờ Việt Nam hiển thị '00:00', không phải '24:00'");
  it.todo("không có 'SA' hay 'CH': 2026-11-14T06:30:00Z hiển thị '13:30'");
  it.todo("kết quả không đổi khi TZ của máy chủ là UTC, America/New_York hay Asia/Tokyo");
  it.todo("nhận cả Date lẫn số mili giây epoch");
  it.todo("Date không hợp lệ (new Date('abc')) hiển thị '—'");
});

describe("formatDate (dd/mm/yyyy theo giờ Việt Nam)", () => {
  it.todo("2026-11-14T03:00:00Z hiển thị '14/11/2026'");
  it.todo("ngày và tháng một chữ số được thêm số 0: 2026-03-05T03:00:00Z hiển thị '05/03/2026'");
  it.todo("Date không hợp lệ hiển thị '—'");

  describe("đổi ngày quanh nửa đêm giờ Việt Nam", () => {
    it.todo("2026-11-14T16:59:59Z (23:59:59 giờ VN) vẫn là '14/11/2026'");
    it.todo("2026-11-14T17:00:00Z (00:00 giờ VN) đã sang '15/11/2026' dù ở UTC vẫn là ngày 14");
    it.todo("2026-12-31T17:00:00Z sang năm mới '01/01/2027' theo giờ VN");
    it.todo("2028-02-28T17:00:00Z là '29/02/2028' (năm nhuận)");
    it.todo("máy chủ ở UTC lúc 2026-11-14T18:00:00Z vẫn cho ngày 15/11/2026");
  });
});

describe("getVnDateParts và toVnDateKey", () => {
  it.todo("2026-11-14T17:30:00Z cho { year: 2026, month: 11, day: 15, weekday: 7 } (Chủ Nhật)");
  it.todo("toVnDateKey cho khoá ngày dạng '2026-11-15' theo giờ VN, dùng để gom dữ liệu theo ngày");
  it.todo("weekday đánh số từ Thứ Hai = 1 tới Chủ Nhật = 7");
  it.todo("Date không hợp lệ ném RangeError thay vì trả ngày sai");
});

describe("formatWeekday", () => {
  it.todo("2026-11-14T03:00:00Z (thứ Bảy) hiển thị 'Thứ Bảy'");
  it.todo("2026-11-15T03:00:00Z hiển thị 'Chủ Nhật'");
  it.todo("2026-11-15T17:30:00Z (Chủ Nhật ở UTC, đã là Thứ Hai ở VN) hiển thị 'Thứ Hai'");
  it.todo("WEEKDAY_LABELS bắt đầu bằng 'Thứ Hai' và kết thúc bằng 'Chủ Nhật'");
  it.todo("Date không hợp lệ hiển thị '—'");
});

describe("startOfVnWeek (tuần bắt đầu Thứ Hai)", () => {
  it.todo("thứ Bảy 14/11/2026 cho 00:00 Thứ Hai 09/11/2026 giờ VN, tức 2026-11-08T17:00:00Z");
  it.todo("chính Thứ Hai 09/11/2026 lúc 08:00 giờ VN trả về 00:00 cùng ngày");
  it.todo("Chủ Nhật 15/11/2026 lúc 23:59 giờ VN vẫn thuộc tuần bắt đầu 09/11/2026");
  it.todo("2026-11-15T17:00:00Z (00:00 Thứ Hai 16/11 giờ VN) đã sang tuần mới bắt đầu 16/11/2026");
  it.todo("tuần vắt qua năm: Thứ Năm 31/12/2026 thuộc tuần bắt đầu Thứ Hai 28/12/2026");
  it.todo("kết quả không đổi khi TZ của máy chủ là UTC hay America/Los_Angeles");
  it.todo("Date không hợp lệ ném RangeError");
});

describe("formatClock (phút từ 00:00 giờ Việt Nam của ngày đang xem)", () => {
  it.todo("1365 hiển thị '22:45' và 370 hiển thị '06:10'");
  it.todo("số âm là tối hôm trước: -30 hiển thị '23:30', -1440 hiển thị '00:00'");
  it.todo("quá 1440 là sang ngày sau: 1470 hiển thị '00:30'; 1440 hiển thị '00:00', không phải '24:00'");
  it.todo("làm tròn tới phút gần nhất: 1364,6 hiển thị '22:45'");
  it.todo("NaN, Infinity, null hoặc undefined hiển thị '—'");
});
