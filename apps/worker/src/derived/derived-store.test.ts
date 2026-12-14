import { describe, it } from "vitest";

// Test case cho đọc và ghi `derived_days`. Thân test chưa viết; kiểm chứng bằng manual test 224, 231.
describe("napIntervals", () => {
  it.todo("điểm [phút bắt đầu, phút kết thúc] của day_series kind nap đổi sang giờ tuyệt đối theo 00:00 giờ Việt Nam của metric_date");
  it.todo("bỏ điểm sai dạng, không hữu hạn hoặc kết thúc không sau bắt đầu; không có dòng nap thì rỗng");
});

describe("loadDerivedDataset", () => {
  it.todo("đọc trong withUserContext của chính người được tính; RLS không trả dòng của người khác");
  it.todo("dataUntil là finished_at lớn nhất của sync_runs succeeded; không có thì mẫu nhịp tim cuối; không vượt now");
  it.todo("nhịp nghỉ ngoài 30–110 không vào nền μ_rhr");
  it.todo("ngày có mục nhật ký Ốm / mệt trong [begin − 28, today] không vào nền μ_rhr (readSickDates cùng khoảng đọc nhịp nghỉ)");
  it.todo("chỉ đọc scores của algo_version hiện hành");
});

describe("readCarryBefore", () => {
  it.todo("trả dòng energy gần nhất trước ngày, cùng algo_version, kèm carry");
  it.todo("bỏ qua dòng chưa đóng (atBed null, đồng bộ trước giờ đi ngủ): trả dòng đã đóng trước nó hoặc null");
  it.todo("carry hỏng (thiếu trường, không phải số): coi như không có, tính lại cả chuỗi");
});

describe("saveStressDays", () => {
  it.todo("upsert theo (user_id, metric_date, kind, algo_version); summary bỏ series và calibration");
  it.todo("nội dung không đổi (bỏ qua updatedAt): không cập nhật, computed_at giữ nguyên");
  it.todo("ngày null: xoá dòng cũ của phiên bản hiện hành, dòng phiên bản khác giữ nguyên");
});

describe("saveEnergyDays", () => {
  it.todo("upsert mọi ngày đã tính kèm carry, computed_at luôn đổi");
  it.todo("CHECK: dòng energy phải có carry, dòng stress không có carry");
});
