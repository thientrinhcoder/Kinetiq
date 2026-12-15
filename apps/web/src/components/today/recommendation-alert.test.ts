import { describe, expect, it } from "vitest";
import { buildAlertBlock } from "./recommendation-alert";

describe("buildAlertBlock", () => {
  it.todo("không có cảnh báo → null");
  it.todo("hrv_low_streak [58,52,49] ms không baseline → '58 → 52 → 49 ms.' và không có 'dưới nền'");
  it.todo("hrv_low_streak có baseline 61 → thêm ', dưới nền 61 ms của bạn.'; câu đọc 'dưới nền 61'");
  it.todo("rhr_high_streak → 'nền 52 bpm'; resp_high → '16,9 → 17,2 lần/phút, nền 15,1.'");
  it.todo("illness → mức Cảnh báo, tiêu đề 'Cảnh báo: có dấu hiệu sắp ốm', không có câu nên đi khám");
  it.todo("nhiều cảnh báo → một khối, tiêu đề theo ốm, HRV, nhịp nghỉ, nhịp thở; dòng còn lại mở đầu bằng tên");
  it.todo("alertBaseline: trường baseline không phải số hoặc không có → null");

  it("spo2_low đứng đầu: tiêu đề Nên kiểm tra với bác sĩ, chuỗi số và lời nhắc sai số, không nêu bệnh", () => {
    const block = buildAlertBlock([
      { code: "illness", series: [], unit: null, baseline: null },
      { code: "spo2_low", series: [89, 88], unit: "pct", baseline: null },
    ]);
    expect(block).toMatchObject({ level: "warning", seeDoctor: true, title: "Nên kiểm tra với bác sĩ" });
    expect(block?.lines.map((line) => line.visible)).toEqual([
      "SpO2 khi ngủ 89% → 88% hai đêm liền, dưới mức 90%.",
      "Đồng hồ đo ở cổ tay có sai số; hôm nay chỉ vận động nhẹ.",
      "HRV thấp và nhịp tim nghỉ cao cùng sáng nay. Hôm nay nên nghỉ.",
    ]);
    expect(block?.lines[0]?.spoken).toBe("SpO2 khi ngủ hai đêm gần nhất: 89 phần trăm, rồi 88 phần trăm, dưới mức 90.");
  });

  it("rhr_very_high: ba ngày liền, cao hơn nền từ 10 trở lên", () => {
    const block = buildAlertBlock([{ code: "rhr_very_high", series: [63, 64, 66], unit: "bpm", baseline: 52 }]);
    expect(block).toMatchObject({ seeDoctor: true, title: "Nên kiểm tra với bác sĩ" });
    expect(block?.lines[0]?.visible).toBe("Nhịp tim nghỉ 63 → 64 → 66 bpm ba ngày liền, cao hơn nền 52 bpm từ 10 trở lên.");
  });

  it("cảnh báo thường không bật mức khuyên đi khám", () => {
    expect(buildAlertBlock([{ code: "hrv_low_streak", series: [58, 52, 49], unit: "ms", baseline: null }])).toMatchObject({
      level: "notice",
      seeDoctor: false,
    });
  });
});
