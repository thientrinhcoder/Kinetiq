import { describe, it } from "vitest";

describe("ScoreRing", () => {
  describe("đủ tin cậy", () => {
    it.todo("Hồi phục 75,7: số '76' cỡ text-metric-xl, '%' tách phần tử riêng, cung stroke-recovery-good dài 75,7% chu vi");
    it.todo("màu cung và nhãn dải lấy từ scoreBand(): Hồi phục 66,5 hiện '67' và cung xanh (dải theo số đã làm tròn)");
    it.todo("mọi điểm có nhãn dải kèm biểu tượng: 'Hồi phục tốt', 'Hồi phục vừa', 'Cần nghỉ ngơi'; Giấc ngủ 'Tối ưu', 'Đủ', 'Thiếu'; Strain 'Ít vận động' … 'Rất cao'");
    it.todo("Giấc ngủ dùng stroke-sleep, Strain dùng stroke-strain và thang 21");
    it.todo("không hiện chip hiệu chỉnh nào");
  });

  describe("learning", () => {
    it.todo("giữa vòng hiện '5/14' và 'ngày', cung stroke-text-subtle dài 5/14 chu vi, không hiện điểm");
    it.todo("có chip 'Đang học cơ thể bạn (5/14 ngày)' với biểu tượng lịch");
    it.todo("ca biên 0/14: chỉ có đường nền, không vẽ cung (không có chấm tròn đầu nét)");
    it.todo("ca biên 13/14 vẫn là learning, chữ '13/14' không tràn khỏi vòng md 104px");
  });

  describe("provisional và độ tin cậy thấp", () => {
    it.todo("provisional: vẫn hiện điểm và màu dải, thêm chip 'Tạm tính' biểu tượng đồng hồ cát");
    it.todo("độ tin cậy thấp: chip 'Độ tin cậy thấp' và dòng lý do 'Thiếu dữ liệu đeo · Chỉ tính buổi tập'");
    it.todo("provisional kèm độ tin cậy thấp: hai chip cạnh nhau, xuống dòng trong cột hẹp, không cắt chữ");
    it.todo("ca lỗi: lowConfidence rỗng thì không hiện chip 'Độ tin cậy thấp' và không có dòng lý do trống");
  });

  describe("không tính được (unscored)", () => {
    it.todo("thiếu HRV: giữa vòng '—', không vẽ cung, không nhãn dải, chip 'Thiếu HRV đêm qua' biểu tượng vòng gạch chéo");
    it.todo("không hiện chip 'Độ tin cậy thấp'; nhãn đọc 'Hồi phục: chưa có điểm. Thiếu HRV đêm qua.'");
    it.todo("ca lỗi: unscored có value số vẫn hiện '—' và không vẽ cung");
  });

  describe("ca lỗi", () => {
    it.todo("value null ngoài giai đoạn học: giữa vòng '—' màu text-subtle, không vẽ cung, nhãn đọc 'chưa có điểm'");
    it.todo("value NaN hoặc âm không làm hỏng SVG (stroke-dashoffset là số hữu hạn)");
  });

  describe("trợ năng và chuyển động", () => {
    it.todo("gốc có role='img' và aria-label đầy đủ từ describeScore; SVG aria-hidden");
    it.todo("cung có animate-ring-fill, --ring-circumference bằng chu vi, stroke-dashoffset là var(--ring-offset) giá trị cuối");
    it.todo("order 1, 2 đặt animation-delay calc(var(--stagger-ring) * n)");
    it.todo("prefers-reduced-motion: reduce: cung hiện ngay giá trị cuối, không chạy từ 0");
    it.todo("không gọi fetch hay API nào");
  });
});
