import { describe, it } from "vitest";

// Test case cho `recomputeUserDerived`. Thân test chưa viết; kiểm chứng bằng manual test 224, 231.
describe("recomputeUserDerived", () => {
  it.todo("chạy trong một transaction có pg_advisory_xact_lock theo người dùng: job thứ hai cùng người chờ job đầu commit");
  it.todo("có số dư trước energyFrom: begin là ngày sau dòng đó; không có: begin là ngày đầu có mẫu nhịp tim");
  it.todo("chưa có mẫu nhịp tim nào: không ghi gì, range null");
  it.todo("người dùng bị xoá giữa lúc xếp job và lúc chạy: userGone true, không ném lỗi để không thử lại");
  it.todo("lỗi đọc hoặc ghi: rollback cả lượt, không ghi nửa chừng, ném lại cho pg-boss thử lại");
  it.todo("ngày sai dạng trong stressDates hoặc energyFrom: ném RangeError trước khi mở transaction");
});
