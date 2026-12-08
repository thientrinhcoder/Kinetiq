import { describe, it } from "vitest";

describe("worker: lệnh schedule:preview", () => {
  it.todo("--date 2026-12-09 in 14 dòng cho hai người thử, mỗi người 7 job, dòng tổng '2 người, 14 job'");
  it.todo("người tin 07:00 có dòng mốc 2026-12-09T06:45+07:00 loại morning, khoá kết thúc ':morning'");
  it.todo("biên: không có kết nối active nào (--no-seed trên database trống) in 'Tổng: 0 người, 0 job'");
  it.todo("lỗi: ngày sai định dạng thì thoát mã 1 với lời lỗi tiếng Việt, không in bảng");
  it.todo("lỗi: thiếu KINETIQ_DATABASE_URL thì thoát mã 1, không in chuỗi kết nối");
});
