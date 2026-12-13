import { describe, expect, it } from "vitest";
import { bodyMeasurementsHref, bodySourceLines } from "./body-model";

describe("noteText", () => {
  it.todo("'Mục tiêu 8.000 bước', 'Tầng xuống 7 tầng', 'Calo nghỉ 1.655 kcal', 'Mục tiêu 57,0 kg', 'Mục tiêu 2.450 ml'");
  it.todo("mã không có số trả null, không ghi 0");
});

describe("compositionCells", () => {
  it.todo("bốn ô: Khối lượng xương '2,4 kg', Tỷ lệ nước '53,8%', Mỡ nội tạng '4', Tuổi trao đổi chất '29 tuổi'");
  it.todo("ô no_data hiện —; cả bốn no_data trả null để ẩn thẻ");
});

describe("ACTIVITY_CARDS và BODY_CARDS", () => {
  it.todo("bảy thẻ Sinh hoạt đúng thứ tự, hai thẻ phút vận động lấy qua xu hướng");
  it.todo("bốn thẻ cơ thể đọc lần đo gần nhất trong khoảng (latest)");
});

describe("bodySourceLines", () => {
  it("gom theo nguồn và ngày, lần đo mới nhất trước", () => {
    expect(
      bodySourceLines([
        { code: "body.fat_pct", source: "manual", measureDate: "2026-11-28" },
        { code: "body.weight", source: "garmin", measureDate: "2026-11-30" },
        { code: "body.bmi", source: "garmin", measureDate: "2026-11-30" },
        { code: "body.muscle", source: "manual", measureDate: "2026-11-28" },
      ]),
    ).toEqual([
      { origin: "Garmin · 30/11/2026", names: "Cân nặng, BMI" },
      { origin: "Nhập tay · 28/11/2026", names: "Tỷ lệ mỡ, Khối lượng cơ" },
    ]);
    expect(bodySourceLines([])).toEqual([]);
  });

  it("đường dẫn trang nhập giữ kịch bản mock", () => {
    expect(bodyMeasurementsHref("ready")).toBe("/toi/so-do-co-the");
    expect(bodyMeasurementsHref("no-data")).toBe("/toi/so-do-co-the?kich-ban=no-data");
  });
});
