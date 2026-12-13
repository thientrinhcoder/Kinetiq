import { describe, it } from "vitest";

describe("worker: handler recompute-scores", () => {
  it.todo("job { userId, dates: ['2026-11-10', '2026-11-11'] } gọi recomputeUserScores với database.db đúng userId và dates");
  it.todo("log 'xong 2 ngày, ghi N dòng, xoá M dòng' kèm id job, không có số đo sức khoẻ");
  it.todo("lỗi: dữ liệu job thiếu userId, dates rỗng hoặc ngày sai dạng thì ném lỗi để pg-boss đánh dấu failed và thử lại");
  it.todo("lỗi: đọc hoặc ghi DB ném thì handler ghi log lỗi kèm id job rồi ném lại, không nuốt lỗi");
  it.todo("nhiều job trong một lô được xử lý lần lượt; job lỗi dừng lô và ném lỗi");
});

describe("recompute-scores xếp recompute-derived", () => {
  it.todo("tính điểm xong thì xếp recompute-derived cùng userId và cùng ngày");
  it.todo("người dùng đã bị xoá: không xếp recompute-derived");
  it.todo("job điểm chạy lại sau lỗi: id cố định nên không sinh job recompute-derived thứ hai");
});
