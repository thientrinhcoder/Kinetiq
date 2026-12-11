import { describe, it } from "vitest";

describe("scores: chia lô lịch sử", () => {
  it.todo("historyBatch từ 2026-10-17 tới 2026-11-14 cho 14 ngày 17/10…30/10 và lô kế bắt đầu 31/10");
  it.todo("historyBatch chạy liên tiếp phủ đủ mọi ngày từ cursorDate tới toDate, không trùng, không sót");
  it.todo("biên: lô cuối ngắn hơn 14 ngày dừng đúng ở toDate và nextCursorDate null");
  it.todo("biên: khoảng đúng 14 ngày là một lô, nextCursorDate null; khoảng 15 ngày là hai lô, lô thứ hai một ngày");
  it.todo("biên: cursorDate bằng toDate cho một ngày, vượt ranh giới tháng và năm nhuận vẫn đúng ngày");
  it.todo("lỗi: cursorDate sau toDate ném RangeError");
  it.todo("historyBatchCount: 28 ngày là 2 lô, 29 ngày là 3 lô, from sau to là 0");
});
