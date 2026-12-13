import { describe, it } from "vitest";

// Test case cho `recomputeUserDerived`. Thân test chưa viết; kiểm chứng bằng manual test 224, 231.
describe("recomputeUserDerived", () => {
  it.todo("chạy trong một transaction có pg_advisory_xact_lock theo người dùng: job thứ hai cùng người chờ job đầu commit");
  it.todo("có số dư trước energyFrom: begin là ngày sau dòng đó; không có: begin là ngày đầu có mẫu nhịp tim");
  it.todo("chưa có mẫu nhịp tim nào: không ghi gì, range null");
  it.todo("đồng bộ 22:00 ngày D, tháo đồng hồ đêm đó, sáng D + 1 job chỉ có ngày D + 1: lượt tính lùi về D, dòng D có atBed, carry D có gapMin 360 và Năng lượng D + 1 khớp lượt tính lại cả hai ngày");
  it.todo("ngày chưa đóng mà lượt tính lùi về cũng được tính lại Căng thẳng; nội dung không đổi thì computed_at giữ nguyên");
  it.todo("full true: bỏ qua số dư đã lưu, tính Căng thẳng mọi ngày và Năng lượng cả chuỗi từ ngày đầu có mẫu");
  it.todo("người dùng bị xoá giữa lúc xếp job và lúc chạy: userGone true, không ném lỗi để không thử lại");
  it.todo("lỗi đọc hoặc ghi: rollback cả lượt, không ghi nửa chừng, ném lại cho pg-boss thử lại");
  it.todo("ngày sai dạng trong stressDates hoặc energyFrom: ném RangeError trước khi mở transaction");
});
