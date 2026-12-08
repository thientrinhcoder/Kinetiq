import { describe, it } from "vitest";

describe("readRawPayloads", () => {
  it.todo("đọc dòng có khoảng ngày giao [from − 1, to + 1] của đúng người và nguồn");
  it.todo("sắp theo fetched_at, endpoint, window_start, id để chuẩn hoá tất định");
  it.todo("không đọc được dòng của người khác (RLS)");
});

describe("normalizeStoredRange", () => {
  it.todo("upsert theo khoá chống trùng; cột đổi lấy từ excluded, updated_at là now(), created_at giữ nguyên");
  it.todo("hr_samples hơn 1.000 dòng được ghi theo từng khúc 1.000");
  it.todo("không sinh dòng ngoài [from, to] dù payload phủ rộng hơn");
  it.todo("nguồn chưa có bộ chuẩn hoá thì lỗi kiểu ngay lúc biên dịch (bảng NORMALIZERS theo DataSource)");
});

describe("deleteNormalizedRange, digestNormalizedRange", () => {
  it.todo("khoảng ngày: metric_date, sleep_date trong [from, to]; ts, start_at trong ngày lịch Việt Nam của khoảng");
  it.todo("băm bỏ id, created_at, updated_at nên chuẩn hoá lại cùng nội dung cho cùng băm");
  it.todo("băm đổi khi một giá trị cột nội dung đổi");
  it.todo("bảng rỗng trong khoảng có số dòng 0 và băm của mảng rỗng");
});
