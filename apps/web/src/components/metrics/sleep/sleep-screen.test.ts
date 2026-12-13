import { describe, it } from "vitest";

describe("SleepScreen", () => {
  it.todo("đủ khối theo thứ tự: tóm tắt, giai đoạn ngủ, tối nay, ngủ trưa, xu hướng, chi tiết");
  it.todo("sáu thẻ xu hướng đúng mã và đúng khoảng ?khoang=; end là ngày đang xem");
  it.todo("một xu hướng lỗi chỉ làm thẻ đó báo lỗi");
  it.todo("API lỗi mạng hoặc 5xx thay phần dưới khung bằng thẻ lỗi có nút Thử lại");
  it.todo("401 trả MetricsScreenSessionExpired");
  it.todo("ngày không có dữ liệu: vòng —, giai đoạn ngủ Chưa có giấc ngủ đêm qua, nhóm Garmin không cung cấp vẫn hiện");
  it.todo("đang học 5/14: vòng 5/14 và chip, ô số không có dòng so với nền");
});

describe("SleepTonight", () => {
  it.todo("hôm nay tiêu đề Đêm nay; ngày khác Tối 01/12");
  it.todo("có giờ nên đi ngủ 22:30 và dòng Garmin gợi ý 22:00–23:00 · Nhu cầu ngủ đêm nay (Garmin) 7g50p");
  it.todo("không có giờ nên đi ngủ thì Chưa tính được giờ nên đi ngủ");
});

describe("SleepNaps", () => {
  it.todo("liệt kê giấc 12:40–13:05 · 25p theo giờ bắt đầu");
  it.todo("nap.total ok bằng 0 và không có giấc: tổng 0p và câu Không có giấc ngủ trưa trong ngày này");
  it.todo("nap.total no_data và không có giấc: chữ Không có dữ liệu, không hiện 0p");
  it.todo("nap.total ok 25 phút mà danh sách giấc rỗng: vẫn hiện 25p và câu Chưa có giờ của từng giấc");
  it.todo("giấc có source null vẫn hiện giờ và thời lượng");
});
