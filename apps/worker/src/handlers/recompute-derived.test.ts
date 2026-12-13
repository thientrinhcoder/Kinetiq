import { describe, it } from "vitest";

describe("processRecomputeDerivedJob", () => {
  it.todo("Căng thẳng tính lại các ngày của job và ngày sau mỗi ngày, Năng lượng từ ngày sớm nhất tới hôm nay");
  it.todo("dữ liệu về muộn một ngày giữa khoảng: chỉ Căng thẳng ngày đó đổi computed_at, Năng lượng ngày đó tới hôm nay đổi");
  it.todo("lỗi: dữ liệu job thiếu userId, dates rỗng hoặc ngày không có thật thì ném lỗi để pg-boss đánh dấu failed");
  it.todo("ngày không qua schema được ghi log lỗi, job vẫn xong");
  it.todo("job có full true thì tính lại cả chuỗi; full không phải boolean thì ném TypeError");
});
