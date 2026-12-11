import { describe, expect, it } from "vitest";
import { computeBaseline, medianAbsoluteDeviation, median, zScore } from "./baseline.js";
import { BASELINE } from "./params/v1.js";
import type { BaselineValue } from "./types.js";

/** Dãy giá trị gắn vào các ngày liền nhau kết thúc ở `lastDate` (ngày D − 1). */
function series(values: readonly number[], lastDate = "2026-12-10"): BaselineValue[] {
  const last = Date.parse(`${lastDate}T00:00:00Z`);
  return values.map((value, i) => ({
    date: new Date(last - (values.length - 1 - i) * 86_400_000).toISOString().slice(0, 10),
    value,
  }));
}

describe("median, MAD (Spec §2.2), tính tay", () => {
  // Nhịp nghỉ 14 đêm: sắp xếp 48 49 50 50 50 50 51 | 51 51 52 52 53 54 55 → trung vị (51 + 51) / 2 = 51.
  // |x − 51| sắp xếp 0 0 0 1 1 1 1 | 1 1 2 2 3 3 4 → MAD = (1 + 1) / 2 = 1.
  const rhr14 = [50, 52, 51, 55, 49, 50, 53, 51, 52, 50, 48, 54, 51, 50];

  it("trung vị dãy chẵn 14 giá trị là 51", () => {
    expect(median(rhr14)).toBe(51);
  });

  it("MAD của dãy 14 giá trị là 1", () => {
    expect(medianAbsoluteDeviation(rhr14, 51)).toBe(1);
  });

  it("trung vị dãy lẻ 3, 1, 2 là 2", () => {
    expect(median([3, 1, 2])).toBe(2);
  });
});

describe("computeBaseline (Spec §2.2), tính tay", () => {
  it("đủ 14 ngày, sàn thắng: μ = 51, σ = max(1,4826 × 1; 1,5) = 1,5, giai đoạn full", () => {
    const rhr14 = [50, 52, 51, 55, 49, 50, 53, 51, 52, 50, 48, 54, 51, 50];
    const stats = computeBaseline(series(rhr14), "2026-12-11", BASELINE.sigmaFloor.restingHr);
    expect(stats).toEqual({ n: 14, stage: "full", mu: 51, sigma: 1.5 });
    // z = (55 − 51) / 1,5 = 2,667; 60 cho (60 − 51) / 1,5 = 6 nên kẹp về 3; 40 kẹp về −3.
    expect(zScore(55, stats)).toBeCloseTo(8 / 3, 12);
    expect(zScore(60, stats)).toBe(3);
    expect(zScore(40, stats)).toBe(-3);
  });

  it("tạm tính 7 ngày, MAD thắng: μ = 4,3, MAD = 0,2, σ = 1,4826 × 0,2 = 0,29652 > sàn 0,08 × 1,5", () => {
    // ln HRV 7 đêm. |x − 4,3| = 0,3 0,2 0,1 0 0,1 0,2 0,3 → sắp xếp 0 0,1 0,1 | 0,2 | 0,2 0,3 0,3 → 0,2.
    const lnHrv7 = [4.0, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6];
    const stats = computeBaseline(series(lnHrv7), "2026-12-11", BASELINE.sigmaFloor.lnHrv);
    expect(stats.n).toBe(7);
    expect(stats.stage).toBe("provisional");
    expect(stats.mu).toBeCloseTo(4.3, 12);
    expect(stats.sigma).toBeCloseTo(0.29652, 12);
  });

  it("tạm tính 9 ngày, sàn nhân 1,5 thắng: MAD = 0 nên σ = 1,5 × 1,5 = 2,25; z(56,5) = 2", () => {
    const rhr9 = [52, 52, 52, 52, 52, 53, 51, 52, 52];
    const stats = computeBaseline(series(rhr9), "2026-12-11", BASELINE.sigmaFloor.restingHr);
    expect(stats).toEqual({ n: 9, stage: "provisional", mu: 52, sigma: 2.25 });
    expect(zScore(56.5, stats)).toBe(2);
  });

  it.todo("cửa sổ là 28 ngày trước D: giá trị của chính ngày D và của ngày D − 29 không vào nền");
  it.todo("giá trị excluded (ngày ốm, ngày không hợp lệ) không vào nền và không tính vào n");
  it.todo("5 giá trị hợp lệ: giai đoạn learning, n = 5, vẫn có μ và σ (sàn không nhân) để hiển thị 5/14");
  it.todo("13 giá trị: provisional; 14 giá trị: full, sàn không nhân 1,5");
  it.todo("n = 0: learning, μ và σ null; zScore trả null");
  it.todo("giá trị trùng ngày: giữ giá trị xuất hiện sau, n đếm một lần");
  it.todo("thứ tự đầu vào không đổi kết quả");
  it.todo("lỗi: ngày D sai dạng (11/12/2026, 2026-02-30) ném RangeError tiếng Việt");
  it.todo("lỗi: sàn σ âm, không hữu hạn hoặc giá trị NaN trong cửa sổ ném RangeError tiếng Việt");
  it.todo("zScore với x không hữu hạn ném RangeError tiếng Việt");
});
