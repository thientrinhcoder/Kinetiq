import { describe, it } from "vitest";

describe("readStrainInput", () => {
  it.todo("ngày có giấc ngủ chính D và D + 1: khoảng đọc từ sleep_end của D tới sleep_end của D + 1");
  it.todo("thiếu giấc ngủ chính D hoặc D + 1: mốc tương ứng là 04:00 giờ Việt Nam, boundary báo 04:00");
  it.todo("chỉ đọc hr_samples và activities có ts, start_at trong [start, end) của ngày sinh lý");
  it.todo("buổi tập bắt đầu trước giờ dậy thuộc ngày sinh lý hôm trước, không vào ngày D");
  it.todo("ngày có mẫu nhịp tim: nguồn hr_samples, buổi stop_watch chèn trùng buổi chính không đổi số mẫu và số giây");
  it.todo("ngày không có mẫu nhịp tim: nguồn activities, buổi phụ bị loại, tổng giây theo vùng bằng khi chưa chèn buổi phụ");
  it.todo("người khác (RLS) đọc ngày đó thấy nguồn none, 0 buổi, không thấy dòng của chủ dữ liệu");
  it.todo("ngày sai dạng ném RangeError trước khi mở transaction");
  it.todo("chỉ đọc: số dòng bốn bảng không đổi sau khi chạy");
});
