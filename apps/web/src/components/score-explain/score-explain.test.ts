import { describe, it } from "vitest";

describe("ScoreExplain", () => {
  it.todo("chỉ trình bày: nhận day và kind, không gọi fetch hay API");
  it.todo("Hồi phục chỉ có mục Vì sao, Chất lượng dữ liệu (kèm dòng trần an toàn); không có phần riêng Giấc ngủ hay Strain");
  it.todo("Giấc ngủ có thêm Nhu cầu ngủ, Chỉ số phụ, Giờ nên đi ngủ; Strain có thêm Buổi tập, Strain mục tiêu, Tải 7/28 ngày");
  it.todo("mục Chất lượng dữ liệu không có cờ: 'Đủ dữ liệu, không có cờ nào.'; cờ trần an toàn không lặp trong danh sách cờ");
  it.todo("ca lỗi: components rỗng khi có điểm: 'Chưa có thành phần giải thích cho điểm này.'");
  it.todo("ca lỗi: bedtime null: 'Chưa đủ dữ liệu giờ dậy để gợi ý giờ đi ngủ.'; không có buổi tập: 'Ngày này chưa có buổi tập nào.'");
  it.todo("ca lỗi: chỉ số phụ null hiện '—' với chữ ẩn 'Chưa có dữ liệu'");
  it.todo("buổi tập có tải cơ bắp > 0 hiện 'Tải cơ bắp 1.240 kg'; tên null thì dùng nhãn loại ('Tập sức mạnh')");
  it.todo("ngày định dạng theo giờ Việt Nam: '2026-12-01' luôn là 'Thứ Ba, 01/12/2026' dù máy chủ chạy UTC");
});
