import { describe, it } from "vitest";

// Test case cho `evaluateAlerts` (Spec §9). Thân test chưa viết; kiểm chứng bằng `pnpm --filter @kinetiq/scoring recommend:demo`.
describe("evaluateAlerts: hrv_low_streak", () => {
  it.todo("bật khi z HRV của 3 ngày liên tiếp đều ≤ −1,0 và trả chuỗi HRV theo ms");
  it.todo("biên: z HRV đúng −1,0 cả 3 ngày thì bật");
  it.todo("biên: z HRV −0,99 ở một ngày thì không bật");
  it.todo("không bật khi chuỗi chỉ có 2 ngày thấp liên tiếp");
  it.todo("bỏ qua và ghi lý do khi một ngày trong chuỗi thiếu HRV");
  it.todo("bỏ qua và ghi lý do khi nền HRV còn ở giai đoạn học");
  it.todo("không bật khi các ngày không liền nhau hoặc chuỗi không kết thúc đúng ngày đang xét");
});

describe("evaluateAlerts: rhr_high_streak", () => {
  it.todo("bật khi nhịp tim nghỉ ≥ μ + max(2σ, 5) trong 3 ngày liên tiếp");
  it.todo("biên: nhịp tim nghỉ đúng μ + max(2σ, 5) thì bật, thấp hơn 1 bpm thì không");
  it.todo("dùng ngưỡng 5 bpm khi 2σ nhỏ hơn 5, dùng 2σ khi 2σ lớn hơn 5");
  it.todo("bỏ qua và ghi lý do khi thiếu số đo hoặc nền chưa đủ");
});

describe("evaluateAlerts: resp_high", () => {
  it.todo("bật khi nhịp thở ≥ μ + 1,5 nhịp/phút trong 2 đêm liên tiếp");
  it.todo("biên: nhịp thở đúng μ + 1,5 thì bật, thấp hơn 0,1 thì không");
  it.todo("không bật khi chỉ 1 đêm cao");
  it.todo("bỏ qua và ghi lý do khi thiếu số đo hoặc nền chưa đủ");
});

describe("evaluateAlerts: illness và thứ tự", () => {
  it.todo("thêm cảnh báo illness không kèm chuỗi số khi cờ dấu hiệu ốm bật");
  it.todo("trả cảnh báo theo thứ tự illness, hrv_low_streak, rhr_high_streak, resp_high");
  it.todo("không trả rhr_very_high, spo2_low, temp_high và không có lời khuyên đi khám");
  it.todo("cùng đầu vào cho cùng kết quả");
});
