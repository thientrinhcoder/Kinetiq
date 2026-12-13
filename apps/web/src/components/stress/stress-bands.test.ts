import { describe, expect, it } from "vitest";
import { bandShares, formatSeconds, formatStress, roundStress, stressBand } from "./stress-bands";

describe("dải Căng thẳng theo số đã làm tròn", () => {
  it.each([
    [0, "rest", "Nghỉ"],
    [25.4, "rest", "Nghỉ"],
    [25.5, "low", "Thấp"],
    [50.4, "low", "Thấp"],
    [50.5, "medium", "Vừa"],
    [75.4, "medium", "Vừa"],
    [75.5, "high", "Cao"],
    [100, "high", "Cao"],
  ] as const)("%s → %s (%s)", (value, band, label) => {
    expect(stressBand(value)).toMatchObject({ band, label });
  });

  it("thiếu số hoặc không hữu hạn: không có dải, hiển thị —", () => {
    expect(stressBand(null)).toBeNull();
    expect(stressBand(Number.NaN)).toBeNull();
    expect(formatStress(undefined)).toBe("—");
    expect(roundStress(140)).toBe(100);
    expect(roundStress(-3)).toBe(0);
    expect(formatStress(36.2)).toBe("36");
  });
});

describe("formatSeconds", () => {
  it("giờ và phút tiếng Việt, làm tròn tới phút", () => {
    expect(formatSeconds(22_320)).toBe("6 giờ 12 phút");
    expect(formatSeconds(7_200)).toBe("2 giờ");
    expect(formatSeconds(2_700)).toBe("45 phút");
    expect(formatSeconds(0)).toBe("0 phút");
    expect(formatSeconds(89)).toBe("1 phút");
  });

  it("thiếu hoặc âm thì —", () => {
    expect(formatSeconds(null)).toBe("—");
    expect(formatSeconds(-1)).toBe("—");
  });
});

describe("bandShares", () => {
  it("tỉ lệ bốn dải cộng 100; không có thời gian có điểm thì null", () => {
    const shares = bandShares({ rest: 600, low: 300, medium: 100, high: 0, activity: 999, uncategorized: 999 })!;
    expect(shares.rest + shares.low + shares.medium + shares.high).toBeCloseTo(100, 9);
    expect(shares.rest).toBeCloseTo(60, 9);
    expect(bandShares({ rest: 0, low: 0, medium: 0, high: 0, activity: 50, uncategorized: 0 })).toBeNull();
  });
});
