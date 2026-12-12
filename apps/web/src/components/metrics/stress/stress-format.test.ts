import { describe, it } from "vitest";

describe("garminText", () => {
  it.todo("mã label dịch nhãn (BALANCED thành Cân bằng), nhãn lạ thành 'Chưa có bản dịch'");
  it.todo("mã số theo danh mục: 32, 6g52p; no_data và unsupported thành null, không bao giờ 0");
  it.todo("garminHasNoData đúng khi cả bảy mã không có số");
});

describe("updatedAtText", () => {
  it.todo("cùng ngày đang xem: 'Cập nhật lúc 22:35'");
  it.todo("khác ngày đang xem: 'Cập nhật lúc 22:35, 02/12'");
  it.todo("mốc thiếu hoặc hỏng: null");
});

describe("stressFooterText", () => {
  it.todo("'Độ phủ dữ liệu đeo 94% · Cập nhật lúc 22:35'; mốc hỏng chỉ còn phần độ phủ");
});

describe("emptyStressDay và emptyEnergyDay", () => {
  it.todo("không có số nào (avg, current là null), chuỗi và khoảng rỗng");
});

describe("sự kiện Body Battery", () => {
  it.todo("tên theo type: SLEEP Ngủ, ACTIVITY Vận động, loại lạ 'Chưa có bản dịch'");
  it.todo("mô tả '23:00, 30/11 · 7g12p' khi khác ngày đang xem, '06:12 · 42p' khi cùng ngày");
  it.todo("câu đọc 'Ngủ, bắt đầu 23:00 ngày 30/11, 7 giờ 12 phút, tăng 62.'; impact âm đọc 'giảm'");
});
