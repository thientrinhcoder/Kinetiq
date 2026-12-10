import { describe, it } from "vitest";

describe("score-state", () => {
  describe("dayProgress", () => {
    it.todo("5 ngày trên 14 trả { collected: 5, required: 14 }");
    it.todo("ca biên 0 ngày và 14 ngày giữ nguyên; 13 ngày không làm tròn lên 14");
    it.todo("ca lỗi: số âm, NaN, Infinity thành 0; số lẻ 5,7 làm tròn xuống 5; vượt 14 kẹp về 14");
    it.todo("ca lỗi: daysRequired thiếu, 0, âm hoặc không nguyên thì dùng 14 ngày (BASELINE_DAYS_REQUIRED)");
  });

  describe("lowConfidenceReasons", () => {
    it.todo("trả lý do theo thứ tự cố định: Thiếu dữ liệu đeo, Thiếu HRV đêm qua, Chỉ tính buổi tập");
    it.todo("bỏ lý do trùng; mảng rỗng hoặc thiếu trường thì không có Độ tin cậy thấp");
    it.todo("trạng thái learning luôn trả mảng rỗng");
  });

  describe("ringFraction", () => {
    it.todo("Hồi phục 75,7 → 0,757; Strain 11,05 → 11,05/21; Giấc ngủ 86,4 → 0,864");
    it.todo("learning 5/14 → 5/14 bất kể value");
    it.todo("ca biên: 0 → 0, 100 → 1, Strain 21 → 1");
    it.todo("ca lỗi: null, NaN, số âm → 0; vượt thang (Hồi phục 120, Strain 25) kẹp về 1");
  });

  describe("formatScoreValue", () => {
    it.todo("Hồi phục 75,7 hiện '76', 75,5 hiện '76' (làm tròn nửa lên), Giấc ngủ 86,4 hiện '86'");
    it.todo("Strain 11,05 hiện '11,1' với dấu phẩy thập phân");
    it.todo("ca lỗi: null hoặc NaN hiện '—'");
  });

  describe("describeScore", () => {
    it.todo("đủ tin cậy: 'Hồi phục 76%, hồi phục tốt.'; 'Giấc ngủ 86 trên 100.'; 'Strain 11,1 trên 21.'");
    it.todo("learning: 'Hồi phục: chưa có điểm. Đang học cơ thể bạn, đã có 5 trên 14 ngày dữ liệu.'");
    it.todo("provisional 9/14: thêm 'Tạm tính, nền cá nhân mới có 9 trên 14 ngày.'");
    it.todo("độ tin cậy thấp: thêm 'Độ tin cậy thấp: thiếu dữ liệu đeo, chỉ tính buổi tập.'");
    it.todo("lý do viết thường chữ đầu nhưng giữ chữ viết tắt: 'thiếu HRV đêm qua', không phải 'thiếu hrv đêm qua'");
    it.todo("provisional kèm độ tin cậy thấp: đọc cả hai câu theo thứ tự tạm tính trước");
    it.todo("ca lỗi: value null ngoài giai đoạn học: 'Hồi phục: chưa có điểm.'");
  });

  describe("scoreStateFromDetail", () => {
    it.todo("scoreDayLearningFixture: Hồi phục null → learning 5/14; Giấc ngủ, Strain có điểm → full không lý do");
    it.todo("scoreDayLowConfidenceFixture: Strain → provisional 9/14 kèm low_wear_coverage, activities_only; Hồi phục → provisional không lý do");
    it.todo("scoreDayReadyFixture: cả ba → full, không lý do");
    it.todo("cờ missing_hrv thành 'Thiếu HRV đêm qua'; cờ không thuộc ba lý do (cap_skin_temp, provisional) bị bỏ qua");
    it.todo("ca lỗi: value null khi stage là provisional hoặc full → full (vòng hiện '—'), không phải learning");
  });
});
