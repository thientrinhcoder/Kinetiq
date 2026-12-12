import type { Energy } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { energyAriaLabel, energyBand, energyCaption, formatEnergy, roundEnergy } from "./energy-bands";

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
    [0, "drained", "Cần nghỉ", "recovery-low"],
    [25, "drained", "Cần nghỉ", "recovery-low"],
    [26, "low", "Đang cạn", "recovery-fair"],
    [50, "low", "Đang cạn", "recovery-fair"],
    [51, "ok", "Ổn", "recovery-good"],
    [75, "ok", "Ổn", "recovery-good"],
    [76, "full", "Dồi dào", "recovery-good"],
    [100, "full", "Dồi dào", "recovery-good"],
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

describe("energyCaption", () => {
  it("hôm nay: Garmin kèm giờ đồng bộ theo giờ Việt Nam", () => {
    expect(energyCaption(base)).toBe("Garmin · 14:02");
    expect(energyCaption({ ...base, asOf: "2026-12-12T07:02:00.000Z" })).toBe("Garmin · 14:02");
  });

  it("ngày đã qua: Cuối ngày", () => {
    expect(energyCaption({ ...base, final: true })).toBe("Cuối ngày");
  });

  it("thiếu giờ đồng bộ: chỉ Garmin", () => {
    expect(energyCaption({ ...base, asOf: null })).toBe("Garmin");
  });

  it("chưa có số: không có chữ phụ", () => {
    expect(energyCaption({ ...base, value: null, band: null, asOf: null })).toBeNull();
    expect(energyCaption({ ...base, value: null, band: null, final: true })).toBeNull();
  });
});

describe("energyAriaLabel", () => {
  it("hôm nay có đủ số, giờ, cao nhất và thấp nhất", () => {
    expect(energyAriaLabel(base)).toBe(
      "Năng lượng 84 phần trăm, mức Dồi dào, Garmin lúc 14:02, cao nhất 85, thấp nhất 28",
    );
  });

  it("ngày đã qua đọc mức cuối ngày", () => {
    expect(energyAriaLabel({ ...base, value: 40, band: "low", final: true })).toBe(
      "Năng lượng 40 phần trăm, mức Đang cạn, mức cuối ngày, cao nhất 85, thấp nhất 28",
    );
  });

  it("thiếu số: chưa có dữ liệu", () => {
    expect(energyAriaLabel({ ...base, value: null, max: null, min: null, band: null, asOf: null })).toBe(
      "Năng lượng: chưa có dữ liệu",
    );
  });
});
