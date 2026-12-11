import { describe, it } from "vitest";

describe("spearman", () => {
  it.todo("hai chuỗi tăng cùng chiều: trả 1; ngược chiều: trả -1");
  it.todo("giá trị trùng nhau dùng hạng trung bình (ties)");
  it.todo("ít hơn 3 cặp hoặc một chuỗi không đổi: trả null thay vì NaN");
});

describe("median", () => {
  it.todo("số phần tử lẻ lấy phần tử giữa, chẵn lấy trung bình hai phần tử giữa");
  it.todo("chuỗi rỗng: trả null");
});

describe("bandShares", () => {
  it.todo("chia điểm Hồi phục thành xanh, vàng, đỏ theo dải của tham số, tính trên số ngày có điểm");
  it.todo("không có điểm nào: tỷ lệ null, không chia cho 0");
});

describe("parseEnergyCsv", () => {
  it.todo("đọc cột ngày và cột năng lượng 1–5, bỏ dòng tiêu đề và dòng để trống năng lượng");
  it.todo("năng lượng ngoài 1–5 hoặc ngày sai dạng: lỗi nêu số dòng, không nêu nội dung dòng khác");
});

describe("buildCalibration", () => {
  it.todo("đếm ngày có dòng điểm, ngày đủ cả ba loại, ngày không tính được (value null) theo từng loại");
  it.todo("bỏ qua dòng value null và confidence null mà không ném lỗi");
  it.todo("Strain ngày ít vận động chỉ lấy ngày không có buổi tập và không mang cờ strain_not_computable");
  it.todo("Strain buổi chạy chỉ lấy buổi có loại chứa 'running', kèm trung vị riêng cho buổi 35–55 phút");
  it.todo("Spearman Hồi phục ↔ Body Battery sáng ghép theo ngày, bỏ ngày thiếu một bên");
  it.todo("Spearman Giấc ngủ ↔ vendor_score ghép theo ngày, bỏ ngày vendor_score null");
  it.todo("Spearman với cảm nhận năng lượng chỉ tính khi có CSV có ít nhất 3 ngày đã điền");
  it.todo("đánh giá đạt, lệch, chưa đủ dữ liệu theo bảng chỉ tiêu 12.3");
});

describe("formatCalibration", () => {
  it.todo("đầu ra chỉ có số tổng hợp: không có mã người dùng, không có chuỗi theo ngày");
  it.todo("hai lần format cùng dữ liệu cho cùng một chuỗi ký tự");
});

describe("parseCalibrationArgs", () => {
  it.todo("đọc --user, --from, --to, --energy; --from và --to bỏ trống là toàn bộ ngày có điểm");
  it.todo("thiếu --user: lỗi kèm cách dùng");
});
