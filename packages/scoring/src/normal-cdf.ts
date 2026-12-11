// Hàm phân phối tích luỹ chuẩn tắc Φ(z) (Spec §2.4), xấp xỉ Abramowitz & Stegun 26.2.17:
// Φ(x) = 1 − φ(x)·(b1·t + b2·t² + b3·t³ + b4·t⁴ + b5·t⁵), t = 1 / (1 + p·x), x ≥ 0; sai số |ε| < 7,5e−8.
// Với x < 0 dùng đối xứng Φ(x) = 1 − Φ(−x).

const P = 0.2316419;
const B = [0.31938153, -0.356563782, 1.781477937, -1.821255978, 1.330274429] as const;
const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

/** Φ(z) trong [0, 1]. Ném `RangeError` khi `z` là NaN. */
export function normalCdf(z: number): number {
  if (Number.isNaN(z)) throw new RangeError("Φ(z) cần z là số, không phải NaN.");
  if (z === Infinity) return 1;
  if (z === -Infinity) return 0;
  const x = Math.abs(z);
  const t = 1 / (1 + P * x);
  // Horner: t·(b1 + t·(b2 + t·(b3 + t·(b4 + t·b5)))).
  const poly = t * (B[0] + t * (B[1] + t * (B[2] + t * (B[3] + t * B[4]))));
  const upper = INV_SQRT_2PI * Math.exp((-x * x) / 2) * poly;
  return z >= 0 ? 1 - upper : upper;
}
