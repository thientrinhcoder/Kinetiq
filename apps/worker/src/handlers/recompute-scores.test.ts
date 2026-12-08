import { describe, it } from "vitest";

describe("worker: handler recompute-scores", () => {
  it.todo("job { userId, dates: ['2026-11-10', '2026-11-11'] } gọi recomputeScores của @kinetiq/scoring đúng userId và dates");
  it.todo("ghi log có cấu trúc event scores.recompute với các ngày nhận được và log 'xong 2 ngày' kèm id job");
  it.todo("lỗi: dữ liệu job thiếu userId, dates rỗng hoặc ngày sai dạng thì ném lỗi để pg-boss đánh dấu failed và thử lại");
  it.todo("lỗi: recomputeScores ném thì handler ghi log lỗi kèm id job rồi ném lại, không nuốt lỗi");
  it.todo("nhiều job trong một lô được xử lý lần lượt; job lỗi dừng lô và ném lỗi");
});
