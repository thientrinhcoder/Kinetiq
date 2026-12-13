import { describe, expect, it } from "vitest";
import {
  GARMIN_SLEEP_BAND_INFO,
  formatGarminSleep,
  garminSleepAriaLabel,
  garminSleepBand,
  garminSleepCaption,
  roundGarminSleep,
} from "./garmin-sleep-bands";

describe("garminSleepBand: biên dải theo ngưỡng qualifier Garmin", () => {
  it.each([
    [0, "poor", "Kém"],
    [59, "poor", "Kém"],
    [60, "fair", "Khá"],
    [79, "fair", "Khá"],
    [80, "good", "Tốt"],
    [89, "good", "Tốt"],
    [90, "excellent", "Rất tốt"],
    [100, "excellent", "Rất tốt"],
  ])("%i là %s (%s)", (value, band, label) => {
    expect(garminSleepBand(value)).toMatchObject({ band, label });
  });

  it("xếp dải theo số đã làm tròn: 79,6 hiện 80 nên là Tốt", () => {
    expect(garminSleepBand(79.6)?.band).toBe("good");
  });

  it("bốn dải có nhãn và biểu tượng khác nhau", () => {
    const infos = Object.values(GARMIN_SLEEP_BAND_INFO);
    expect(new Set(infos.map((i) => i.label)).size).toBe(4);
    expect(new Set(infos.map((i) => i.icon)).size).toBe(4);
  });

  it.each([[null], [undefined], [Number.NaN]])("%s không có dải, hiện —", (value) => {
    expect(garminSleepBand(value)).toBeNull();
    expect(roundGarminSleep(value)).toBeNull();
    expect(formatGarminSleep(value)).toBe("—");
  });
});

describe("dòng nguồn và lời cho trình đọc màn hình", () => {
  it("có số: dòng nguồn chỉ là Garmin, không có giờ", () => {
    expect(garminSleepCaption({ value: 84, band: "good", source: "garmin" })).toBe("Garmin");
  });

  it("chưa có số: không có dòng nguồn", () => {
    expect(garminSleepCaption({ value: null, band: null, source: "garmin" })).toBeNull();
  });

  it("aria-label nêu số, mức và nguồn", () => {
    expect(garminSleepAriaLabel({ value: 84, band: "good", source: "garmin" })).toBe("Giấc ngủ 84 phần trăm, mức Tốt, Garmin");
    expect(garminSleepAriaLabel({ value: null, band: null, source: "garmin" })).toBe("Giấc ngủ: chưa có dữ liệu");
  });
});
