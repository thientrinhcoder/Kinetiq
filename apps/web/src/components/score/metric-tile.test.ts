import { describe, it } from "vitest";

describe("MetricTile", () => {
  describe("đủ tin cậy", () => {
    it.todo("hiện nhãn 'HRV đêm', số '61' font-numeric tabular-nums, đơn vị 'ms' phần tử riêng và dòng '+3 ms so với nền'");
    it.todo("không hiện chip hiệu chỉnh nào");
  });

  describe("learning", () => {
    it.todo("có số đo: vẫn hiện '61 ms', ẩn dòng so với nền, hiện thanh tiến độ 5/14 và chip 'Đang học cơ thể bạn (5/14 ngày)'");
    it.todo("không có số đo (ô điểm Hồi phục): hiện '5/14' và 'ngày' thay cho số");
    it.todo("ca biên 0/14: thanh tiến độ rỗng nhưng vẫn có đường nền");
  });

  describe("calibrationNote", () => {
    it.todo("mặc định hiện chip hiệu chỉnh (màn giải thích điểm giữ nguyên hành vi)");
    it.todo("calibrationNote=false ở trạng thái learning: còn thanh tiến độ 5/14, không có chip 'Đang học cơ thể bạn (5/14 ngày)'");
  });

  describe("provisional và độ tin cậy thấp", () => {
    it.todo("provisional: giữ số và dòng so với nền, thêm chip 'Tạm tính'");
    it.todo("độ tin cậy thấp 'Thiếu dữ liệu đeo': chip 'Độ tin cậy thấp' và dòng lý do, có chữ ẩn 'Lý do:' cho trình đọc màn hình");
    it.todo("unscored thiếu HRV: số '—' kèm chữ ẩn 'Chưa có dữ liệu', chip 'Thiếu HRV đêm qua', không có chip 'Độ tin cậy thấp'");
    it.todo("ba lý do cùng lúc xuống dòng trong ô rộng 179px, không cuộn ngang");
  });

  describe("ca lỗi", () => {
    it.todo("value null hoặc '—' ngoài giai đoạn học: hiện '—' aria-hidden và chữ ẩn 'Chưa có dữ liệu'");
    it.todo("delta null: không hiện dòng so với nền trống");
  });

  describe("tương tác và trợ năng", () => {
    it.todo("có href: cả ô là liên kết, cao ≥ 44px, có nhấn (surface-pressed) và vòng focus");
    it.todo("không có href: là khối tĩnh, không nằm trong thứ tự Tab");
    it.todo("thanh tiến độ và biểu tượng chip aria-hidden; trạng thái đọc bằng chữ của chip");
    it.todo("không gọi fetch hay API nào");
  });
});
