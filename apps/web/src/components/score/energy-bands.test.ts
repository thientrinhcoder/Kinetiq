import type { Energy } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { ENERGY_BAND_INFO, ENERGY_COLOR_CLASSES, energyAriaLabel, energyBand, energyCaption, formatEnergy, roundEnergy } from "./energy-bands";

const base: Energy = {
  value: 84,
  max: 85,
  min: 28,
  band: "full",
  source: "garmin",
  asOf: "2026-12-12T14:02:00+07:00",
  final: false,
};

describe("energyBand", () => {
  it.each([
    [0, "drained", "Cần nghỉ", "energy-drained"],
    [25, "drained", "Cần nghỉ", "energy-drained"],
    [26, "low", "Đang cạn", "energy-low"],
    [50, "low", "Đang cạn", "energy-low"],
    [51, "ok", "Ổn", "energy-ok"],
    [75, "ok", "Ổn", "energy-ok"],
    [76, "full", "Dồi dào", "energy-full"],
    [100, "full", "Dồi dào", "energy-full"],
  ])("%i → %s, nhãn '%s', token %s", (value, band, label, colorToken) => {
    expect(energyBand(value)).toEqual({ band, label, colorToken });
  });

  it("làm tròn trước khi xếp dải: 75,5 hiện 76 nên là Dồi dào, 25,4 hiện 25 nên là Cần nghỉ", () => {
    expect(energyBand(75.5)?.band).toBe("full");
    expect(energyBand(25.4)?.band).toBe("drained");
  });

  it("thiếu hoặc không hữu hạn thì không có dải", () => {
    expect(energyBand(null)).toBeNull();
    expect(energyBand(undefined)).toBeNull();
    expect(energyBand(Number.NaN)).toBeNull();
  });
});

describe("roundEnergy và formatEnergy", () => {
  it("kẹp vào 0–100 rồi làm tròn", () => {
    expect(roundEnergy(-4)).toBe(0);
    expect(roundEnergy(130)).toBe(100);
    expect(roundEnergy(83.6)).toBe(84);
  });

  it("thiếu số hiện —", () => {
    expect(formatEnergy(null)).toBe("—");
    expect(formatEnergy(84)).toBe("84");
    expect(formatEnergy(0)).toBe("0");
  });
});

const DAY = "2026-12-12";

describe("energyCaption", () => {
  it("cùng ngày với date: Garmin kèm giờ, theo giờ Việt Nam", () => {
    expect(energyCaption(base, DAY)).toBe("Garmin · 14:02");
    expect(energyCaption({ ...base, asOf: "2026-12-12T07:02:00.000Z" }, DAY)).toBe("Garmin · 14:02");
  });

  it("khác ngày với date: thêm ngày/tháng", () => {
    const energy = { ...base, asOf: "2026-12-11T09:19:00.000Z" };
    expect(energyCaption(energy, "2026-12-11")).toBe("Garmin · 16:19");
    expect(energyCaption(energy, "2026-12-12")).toBe("Garmin · 16:19, 11/12");
  });

  it("ngày theo giờ Việt Nam, không theo UTC: 23:30Z ngày 11 là 06:30 ngày 12", () => {
    expect(energyCaption({ ...base, asOf: "2026-12-11T23:30:00.000Z" }, DAY)).toBe("Garmin · 06:30");
  });

  it("final: Cuối ngày", () => {
    expect(energyCaption({ ...base, final: true }, DAY)).toBe("Cuối ngày");
  });

  it("thiếu giờ: chỉ Garmin", () => {
    expect(energyCaption({ ...base, asOf: null }, DAY)).toBe("Garmin");
  });

  it("chưa có số: không có chữ phụ", () => {
    expect(energyCaption({ ...base, value: null, band: null, asOf: null }, DAY)).toBeNull();
    expect(energyCaption({ ...base, value: null, band: null, final: true }, DAY)).toBeNull();
  });
});

describe("energyAriaLabel", () => {
  it("cùng ngày có đủ số, giờ, cao nhất và thấp nhất", () => {
    expect(energyAriaLabel(base, DAY)).toBe(
      "Năng lượng 84 phần trăm, mức Dồi dào, Garmin lúc 14:02, cao nhất 85, thấp nhất 28",
    );
  });

  it("khác ngày đọc cả ngày", () => {
    expect(energyAriaLabel({ ...base, value: 40, band: "low", asOf: "2026-12-11T09:19:00.000Z" }, DAY)).toBe(
      "Năng lượng 40 phần trăm, mức Đang cạn, Garmin lúc 16:19 ngày 11/12, cao nhất 85, thấp nhất 28",
    );
  });

  it("final đọc mức cuối ngày", () => {
    expect(energyAriaLabel({ ...base, value: 40, band: "low", final: true }, DAY)).toBe(
      "Năng lượng 40 phần trăm, mức Đang cạn, mức cuối ngày, cao nhất 85, thấp nhất 28",
    );
  });

  it("thiếu số: chưa có dữ liệu", () => {
    expect(energyAriaLabel({ ...base, value: null, max: null, min: null, band: null, asOf: null }, DAY)).toBe(
      "Năng lượng: chưa có dữ liệu",
    );
  });
});

describe("màu bốn dải Năng lượng", () => {
  it("mỗi dải có token riêng, không mượn màu Hồi phục", () => {
    const tokens = Object.values(ENERGY_BAND_INFO).map((info) => info.colorToken);
    expect(new Set(tokens).size).toBe(4);
    for (const token of tokens) expect(token).toMatch(/^energy-/);
  });

  it("lớp Tailwind khớp token của từng dải", () => {
    for (const info of Object.values(ENERGY_BAND_INFO)) {
      expect(ENERGY_COLOR_CLASSES[info.colorToken]).toEqual({
        text: `text-${info.colorToken}`,
        stroke: `stroke-${info.colorToken}`,
      });
    }
  });
});
