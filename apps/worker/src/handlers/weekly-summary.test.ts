import { describe, expect, it } from "vitest";
import { processWeeklySummaryJob } from "./weekly-summary.js";

describe("handler weekly-summary", () => {
  it("lỗi: job thiếu userId hoặc weekStart không phải Thứ Hai thì ném lỗi trước khi chạm DB", async () => {
    const db = {} as never;
    await expect(processWeeklySummaryJob(db, { weekStart: "2026-12-07" })).rejects.toThrow("thiếu userId");
    await expect(processWeeklySummaryJob(db, { userId: "u", weekStart: "2026-12-08" })).rejects.toThrow("Thứ Hai");
    await expect(processWeeklySummaryJob(db, null)).rejects.toThrow(TypeError);
  });

  it.todo("job tuần 07/12–13/12/2026 lưu đúng một dòng weekly_summaries với message_text khác rỗng");
  it.todo("chạy hai lần cùng tuần vẫn một dòng, generated_at và nội dung là của lần sau");
  it.todo("dữ liệu của người khác không vào tổng kết (withUserContext của chính người trong job)");
  it.todo("mục nhật ký riêng tư không có trong payload hay message_text");
  it.todo("lỗi: schema từ chối tổng kết thì giao dịch huỷ, không có dòng dở, job được thử lại");
  it.todo("lỗi upsert: log chỉ có tên lỗi và mã Postgres, không có message chứa tham số truy vấn");
});
