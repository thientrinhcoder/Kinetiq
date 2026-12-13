import { describe, it } from "vitest";

// Test case cho dải nền và lịch sử cảnh báo lệch nền (Spec §2.2, §9). Thân test chưa viết; kiểm chứng bằng
// `pnpm --filter @kinetiq/scoring stress-energy:demo`.
describe("baselineDeviation: dải nền", () => {
  it.todo("mỗi ngày trong khoảng có dải nền tính từ 28 ngày trước ngày đó, không gồm chính ngày đó");
  it.todo("HRV: tâm e^μ theo ms, thấp e^(μ − σ), cao e^(μ + σ), sd là nửa độ rộng dải");
  it.todo("nhịp nghỉ và nhịp thở: dải μ ± σ cùng đơn vị, σ không dưới sàn 1,5 và 0,3");
  it.todo("nền 7–13 ngày có stage provisional; từ 14 ngày là full");
  it.todo("nền dưới 7 ngày cho dải null");
  it.todo("ngày có giá trị không vào nền (validateDay loại) thì không tính vào dải");
});

describe("baselineDeviation: lịch sử cảnh báo", () => {
  it.todo("HRV thấp 3 đêm liên tiếp chỉ bật hrv_low_streak ở đêm thứ ba");
  it.todo("không có cảnh báo chuỗi từ dữ liệu một đêm");
  it.todo("nhịp nghỉ đúng μ + max(2σ, 5) trong 3 ngày bật rhr_high_streak; thấp hơn 1 bpm ở một ngày thì không");
  it.todo("nhịp thở đúng μ + 1,5 trong 2 đêm bật resp_high");
  it.todo("ngày có từ 2 dấu hiệu trở lên bật illness theo luật sẵn có của alerts.ts");
  it.todo("thiếu số đo một ngày trong chuỗi thì ghi bỏ qua kèm lý do");
  it.todo("không bao giờ trả temp_high, rhr_very_high, spo2_low");
  it.todo("khoảng đúng 90 ngày trả 90 phần tử, cũ trước");
  it.todo("cùng đầu vào cho cùng kết quả");
  it.todo("lỗi: khoảng 91 ngày, ngày đầu sau ngày cuối hoặc ngày sai dạng thì ném RangeError");
});
