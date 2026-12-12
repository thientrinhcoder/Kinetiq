import { describe, it } from "vitest";

describe("nhãn bộ chọn ngày (hôm nay 11/12/2026, Thứ Sáu)", () => {
  it.todo("hôm nay là 'Hôm nay, 11/12'");
  it.todo("hôm qua là 'Hôm qua, 10/12'");
  it.todo("09/12 cùng năm là 'Thứ Tư, 09/12' (đúng thứ theo lịch)");
  it.todo("năm khác là 'Thứ Tư, 31/12/2025' kèm năm");
  it.todo("đầu ngày giờ Việt Nam (00:30 ngày 11/12 giờ Việt Nam, vẫn là 10/12 theo UTC) vẫn là 'Hôm nay'");
});

describe("nhãn gọn dateLabelShort (hôm nay 11/12/2026, Thứ Sáu)", () => {
  it.todo("hôm nay là 'Hôm nay', hôm qua là 'Hôm qua'");
  it.todo("09/12 là 'T4, 09/12'; Chủ Nhật 06/12 là 'CN, 06/12'");
  it.todo("năm khác là 'T4, 31/12/2025' kèm năm");
});

describe("đọc ?ngay=", () => {
  it.todo("không có tham số: ngày đang xem là hôm nay");
  it.todo("ngày hợp lệ trong quá khứ (2026-12-09): giữ nguyên ngày");
  it.todo("ngày tương lai (2026-12-12): chuyển hướng về /");
  it.todo("sai dạng ('abc', '2026-1-5', '') hoặc không có trên lịch ('2026-02-30'): chuyển hướng về /");
  it.todo("tham số lặp (?ngay=a&ngay=b): chuyển hướng về /");
});

describe("liên kết ngày", () => {
  it.todo("shiftDate qua tháng và năm đúng lịch (01/01/2027 lùi 1 ngày là 31/12/2026; năm nhuận 29/02/2028)");
  it.todo("dateHref của hôm nay là '/', của ngày khác là '/?ngay=2026-12-10'");
  it.todo("dateHref giữ tham số kich-ban khi truyền vào");
  it.todo("tên đọc ngày kề: 'Thứ Năm 10/12'");
});

describe("recommendationHeading", () => {
  it.todo("hôm nay là 'Khuyến nghị hôm nay', hôm qua là 'Khuyến nghị hôm qua'");
  it.todo("ngày cũ cùng năm là 'Khuyến nghị ngày 09/12'; năm khác thêm năm: 'Khuyến nghị ngày 31/12/2025'");
});
