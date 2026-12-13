import type { ManualBodyMeasurement } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import {
  BODY_DATE_MESSAGE,
  BODY_EMPTY_MESSAGE,
  bodyNoticeMessage,
  buildBodyRequest,
  emptyBodyForm,
  hasSecondaryValues,
  mapBodyApiErrors,
  measurementToForm,
  summarizeMeasurement,
  validateBodyForm,
  weightChanges,
} from "./body-measurements-logic";

const TODAY = "2026-12-13";
const visit: ManualBodyMeasurement = {
  measureDate: "2026-12-05",
  weightKg: 68.4,
  bodyFatPct: 22.5,
  muscleMassKg: 49.8,
  boneMassKg: 2.9,
  bodyWaterPct: null,
  visceralFat: 7,
  metabolicAge: null,
  updatedAt: "2026-12-05T03:10:00.000Z",
};

function withValues(values: Partial<ReturnType<typeof emptyBodyForm>["values"]>, date = "2026-12-05") {
  const form = emptyBodyForm(TODAY);
  return { measureDate: date, values: { ...form.values, ...values } };
}

describe("biểu mẫu lần khám", () => {
  it("lần khám đã lưu về ô nhập với dấu phẩy, ô không đo để trống", () => {
    const form = measurementToForm(visit);
    expect(form.values.weightKg).toBe("68,4");
    expect(form.values.visceralFat).toBe("7");
    expect(form.values.bodyWaterPct).toBe("");
    expect(hasSecondaryValues(form)).toBe(true);
    expect(hasSecondaryValues(withValues({ weightKg: "68,4" }))).toBe(false);
  });

  it("nhận '68,4' và '68.4'; ngoài khoảng dùng cùng câu với API", () => {
    expect(validateBodyForm(withValues({ weightKg: "68,4", bodyFatPct: "22.5" }), TODAY)).toEqual({});
    expect(validateBodyForm(withValues({ bodyFatPct: "75" }), TODAY)).toEqual({ bodyFatPct: "Tỷ lệ mỡ phải từ 2 đến 70%." });
    expect(validateBodyForm(withValues({ boneMassKg: "0,4" }), TODAY)).toEqual({
      boneMassKg: "Khối lượng xương phải từ 0,5 đến 10 kg.",
    });
    expect(validateBodyForm(withValues({ visceralFat: "7,5" }), TODAY)).toEqual({
      visceralFat: "Mỡ nội tạng phải là số nguyên từ 1 đến 59.",
    });
    expect(validateBodyForm(withValues({ weightKg: "sáu mươi" }), TODAY).weightKg).toBe(
      "Cân nặng phải từ 30 đến 250 kg.",
    );
  });

  it("không có ô nào thì báo cần ít nhất một chỉ số; ngày tương lai báo ngày", () => {
    expect(validateBodyForm(withValues({}), TODAY)).toEqual({ weightKg: BODY_EMPTY_MESSAGE });
    expect(validateBodyForm(withValues({ weightKg: "68" }, "2026-12-14"), TODAY)).toEqual({ measureDate: BODY_DATE_MESSAGE });
  });

  it("thân PUT gửi đủ bảy trường, ô trống là null", () => {
    expect(buildBodyRequest(withValues({ weightKg: "68,4", visceralFat: "7" }))).toEqual({
      weightKg: 68.4,
      bodyFatPct: null,
      muscleMassKg: null,
      boneMassKg: null,
      bodyWaterPct: null,
      visceralFat: 7,
      metabolicAge: null,
    });
  });

  it("chỉ đổi cân nặng mới kéo theo tính lại điểm", () => {
    expect(weightChanges(undefined, { weightKg: 68.4 })).toBe(true);
    expect(weightChanges(undefined, { weightKg: null, bodyFatPct: 22 })).toBe(false);
    expect(weightChanges(visit, { weightKg: 68.4, bodyFatPct: 21 })).toBe(false);
    expect(weightChanges(visit, { weightKg: 67.9 })).toBe(true);
  });
});

describe("hiển thị", () => {
  it("tóm tắt lần khám", () => {
    expect(summarizeMeasurement(visit)).toBe("68,4 kg · Mỡ 22,5% · Cơ 49,8 kg · +2 chỉ số");
  });

  it("lỗi 400 theo path vào ô; path 'date' là ô ngày đo", () => {
    expect(
      mapBodyApiErrors([
        { path: "bodyFatPct", message: "Câu một" },
        { path: "bodyFatPct", message: "Câu hai" },
        { path: "date", message: "Ngày" },
        { path: "", message: "Lạ" },
      ]),
    ).toEqual({ fields: { bodyFatPct: "Câu một", measureDate: "Ngày" }, unmapped: ["Lạ"] });
  });

  it("dải sau khi lưu", () => {
    expect(bodyNoticeMessage("saved", "05/12/2026", true)).toBe(
      "Đã lưu lần khám ngày 05/12/2026. Kinetiq đang tính lại điểm 28 ngày gần nhất, có thể mất vài phút.",
    );
    expect(bodyNoticeMessage("deleted", "05/12/2026", false)).toBe("Đã xoá lần khám ngày 05/12/2026.");
  });
});
