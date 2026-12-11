import { describe, it } from "vitest";

describe("readStrainInput", () => {
  it.todo("ngày có bản sleeps D và D + 1: window từ sleep_end của D tới sleep_start của D + 1 (giờ đi ngủ đêm D)");
  it.todo("ngủ 23:30 ngày 10/12 dậy 06:10 ngày 11/12: mẫu 23:45 ngày 10/12 không vào Strain 10/12 lẫn 11/12");
  it.todo("dayWindow từ sleep_end của D tới sleep_end của D + 1; buổi tập đọc theo dayWindow");
  it.todo("thiếu bản sleeps D: window và dayWindow bắt đầu 04:00 giờ Việt Nam, boundary.start báo 04:00");
  it.todo("thiếu bản sleeps D + 1: window kết thúc 04:00 ngày D + 1, boundary.end báo 04:00");
  it.todo("không lọc khung 03:00–14:00: bản sleeps 08:00–15:30 vẫn là giờ dậy của ngày đó");
  it.todo("chỉ đọc hr_samples có ts trong window và activities có start_at trong dayWindow");
  it.todo("buổi tập bắt đầu trước giờ dậy thuộc ngày sinh lý hôm trước, không vào ngày D");
  it.todo("ngày có mẫu nhịp tim: nguồn hr_samples, buổi stop_watch chèn trùng buổi chính không đổi số mẫu và số giây");
  it.todo("ngày không có mẫu nhịp tim: nguồn activities, buổi phụ bị loại, tổng giây theo vùng bằng khi chưa chèn buổi phụ");
  it.todo("người khác (RLS) đọc ngày đó thấy nguồn none, 0 buổi, không thấy dòng của chủ dữ liệu");
  it.todo("ngày sai dạng ném RangeError trước khi mở transaction");
  it.todo("chỉ đọc: số dòng bốn bảng không đổi sau khi chạy");
});
