import { describe, it } from "vitest";

// Test case cho luật Căng thẳng và Năng lượng (Spec §10.6). Thân test chưa viết; kiểm chứng bằng
// `pnpm --filter @kinetiq/scoring recommend:demo`.
describe("stressHighPct", () => {
  it.todo("tỷ lệ dải Cao = giây dải Cao / tổng giây bốn dải × 100, không tính vận động và không đo");
  it.todo("không có giây nào ở bốn dải: trả null, không trả 0");
});

describe("stressBaselines (nền 28 ngày §2.2)", () => {
  it.todo("chỉ lấy 28 ngày trước ngày tính, không gồm chính ngày đó; ngày có avg null bị bỏ");
  it.todo("μ là trung vị, σ = max(1,4826 × MAD, sàn); sàn Căng thẳng TB 2 điểm, dải Cao 1 điểm phần trăm");
  it.todo("biên: 6 ngày là learning, 7 ngày provisional (sàn nhân 1,5), 14 ngày full");
  it.todo("ném RangeError khi ngày sai dạng, avg ngoài 0–100 hoặc thời gian dải âm");
});

describe("peakStressHour", () => {
  it.todo("gộp điểm 7 ngày trước ngày khuyến nghị theo giờ đồng hồ, chọn giờ có trung bình cao nhất, trả dạng 16:00");
  it.todo("chỉ xét 08:00–20:00: điểm lúc 07:58 và 20:00 không tính");
  it.todo("hoà giữa hai giờ: chọn giờ sớm hơn");
  it.todo("một trong 7 ngày thiếu hoặc avg null: trả null để gợi ý 15:00");
  it.todo("không giờ nào trong khung có điểm: trả null");
});

describe("evaluateStressRule", () => {
  it.todo("hôm qua không có Căng thẳng: skipped với lý do Chưa có Căng thẳng hôm qua");
  it.todo("cả hai nền đang học: skipped với lý do Chưa đủ 7 ngày để có nền Căng thẳng");
  it.todo("một nền đang học, nền kia đủ: chỉ xét chỉ số có nền");
  it.todo("facts có yesterdayAvg, yesterdayHighPct, hai ngưỡng μ + 1σ, triggered, breathingAt, breathingWindow");
});

describe("evaluateEnergyRule", () => {
  it.todo("đọc điểm phút 840 của chuỗi EnergyDay; low khi số đã làm tròn dưới 30");
  it.todo("chuỗi chưa có phút 840 hoặc điểm null: trả null");
  it.todo("ném RangeError khi ngày khác ngày khuyến nghị hoặc giá trị ngoài 5–100");
});
