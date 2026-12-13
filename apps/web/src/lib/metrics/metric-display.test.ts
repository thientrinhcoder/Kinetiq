import { describe, it } from "vitest";

describe("viewMetric", () => {
  it.todo("mã ok có số cho text và đơn vị theo danh mục: sleep.asleep 372 là 6g12p, sleep.resp_avg 14,2 là 14,2 nhịp thở/phút");
  it.todo("mã nhãn dịch theo bảng: circadian.alignment_status ALIGNED là Khớp nhịp sinh học; giá trị lạ là Chưa có bản dịch");
  it.todo("mã dạng khoảng ghép hai đầu: strain.target 11,1–14,1, sleep.vendor_bedtime_window 22:00–23:00");
  it.todo("mã không có trong phản hồi hoặc no_data cho no_data, không bao giờ cho 0");
  it.todo("giá trị NaN hoặc Infinity coi là no_data");
  it.todo("mã unsupported của danh mục (sleep.hypnogram, load.vendor_acute) luôn là unsupported dù phản hồi thiếu");
});

describe("baselineNote", () => {
  it.todo("nền 414 và giá trị 372 phút cho −42p so với nền và câu đọc giảm 42 phút so với nền");
  it.todo("không có baseline (đang học) cho null");
  it.todo("giá trị không ok cho null");
});

describe("numberOf", () => {
  it.todo("trả số khi ok, null khi no_data hoặc unsupported");
});

describe("findMetric", () => {
  it.todo("trả đúng phần tử theo mã; mã vắng trả undefined");
});

describe("viewMetric với nhãn", () => {
  it.todo("mã nhãn có text null hoặc rỗng cho no_data, không hiện Chưa có bản dịch như ok");
});

describe("baselineNote với dải nền của ngày", () => {
  it.todo("mã không mang nền riêng dùng dải baselineBands truyền vào: 58 với tâm 54 là +4 ms so với nền");
  it.todo("dấu trừ U+2212 cho chênh âm: −2 nhịp/phút so với nền");
  it.todo("chênh làm tròn về 0 không có dấu: 0 ms so với nền");
});
