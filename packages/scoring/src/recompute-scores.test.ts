import { describe, it } from "vitest";

describe("recomputeScores", () => {
  it.todo("nhận userId và hai ngày 2026-11-10, 2026-11-11 thì trả recomputedDays 2");
  it.todo("ghi đúng một dòng log JSON event scores.recompute gồm userId, dates đã sắp tăng dần, recomputedDays, scoring pending");
  it.todo("ngày trùng trong đầu vào chỉ tính một lần");
  it.todo("không ghi log giá trị đo sức khoẻ, chỉ userId và ngày");
  it.todo("log tuỳ chọn qua deps.log thay cho stdout");
  it.todo("danh sách ngày rỗng: ném RangeError, không ghi log");
  it.todo("userId rỗng hoặc chỉ khoảng trắng: ném RangeError");
  it.todo("ngày sai dạng (2026-11-1) hoặc không có thật (2026-02-30): ném RangeError nêu ngày sai");
  it.todo("chạy hai lần cùng đầu vào cho cùng kết quả");
});
