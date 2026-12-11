import { describe, expect, it } from "vitest";
import { normalCdf } from "./normal-cdf.js";

// Giá trị tham chiếu Φ(z) lấy từ bảng chuẩn (15 chữ số), độc lập với xấp xỉ A&S 26.2.17.
const REFERENCE: ReadonlyArray<readonly [number, number]> = [
  [0, 0.5],
  [1, 0.8413447460685429],
  [-1, 0.15865525393145707],
  [2, 0.9772498680518208],
  [-2, 0.022750131948179195],
  [3, 0.9986501019683699],
  [-3, 0.0013498980316301035],
];

describe("normalCdf (Spec §2.4, Abramowitz & Stegun 26.2.17)", () => {
  it.each(REFERENCE)("Φ(%d) sai số dưới 1e−7 so với giá trị tham chiếu", (z, expected) => {
    expect(Math.abs(normalCdf(z) - expected)).toBeLessThan(1e-7);
  });

  it("đối xứng: Φ(z) + Φ(−z) = 1 tại ±1, ±2, ±3", () => {
    for (const z of [1, 2, 3]) expect(normalCdf(z) + normalCdf(-z)).toBeCloseTo(1, 12);
  });

  it.todo("tăng đơn điệu trên [−6, 6] với bước 0,01");
  it.todo("z = 0,697 cho 100 × Φ = 75,7 như ví dụ Hồi phục của Spec §13");
  it.todo("biên: +Infinity cho 1, −Infinity cho 0, z = 40 cho đúng 1 không vượt 1");
  it.todo("lỗi: NaN ném RangeError tiếng Việt");
});
