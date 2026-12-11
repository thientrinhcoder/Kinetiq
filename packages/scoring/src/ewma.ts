// Trung bình trượt hàm mũ (Spec §2.3):
//   λ_N = 2 / (N + 1);  EWMA_N(D) = λ_N × x_D + (1 − λ_N) × EWMA_N(D − 1).
// Khởi tạo bằng trung bình các ngày có dữ liệu đầu tiên: N ngày đầu của chuỗi trả trung bình cộng dồn,
// giá trị ở ngày thứ N là mồi cho công thức truy hồi từ ngày N + 1. Ngày không vận động là 0, không
// phải thiếu dữ liệu, nên chuỗi bắt đầu từ ngày có dữ liệu đầu tiên và liền mạch tới D.

/** λ_N = 2 / (N + 1). */
export function ewmaLambda(n: number): number {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`Số ngày EWMA phải là số nguyên dương, nhận ${n}.`);
  return 2 / (n + 1);
}

/**
 * EWMA_N cho từng ngày của `values` (cũ trước, mới sau, mỗi phần tử một ngày liền nhau). Trả mảng cùng
 * độ dài; phần tử cuối là EWMA của ngày cuối. Ném `RangeError` khi giá trị âm hoặc không hữu hạn.
 */
export function ewmaSeries(values: readonly number[], n: number): number[] {
  const lambda = ewmaLambda(n);
  const out: number[] = [];
  let sum = 0;
  values.forEach((x, i) => {
    if (!Number.isFinite(x) || x < 0) {
      throw new RangeError(`Giá trị EWMA ở vị trí ${i} phải là số hữu hạn không âm, nhận ${x}.`);
    }
    if (i < n) {
      sum += x;
      out.push(sum / (i + 1));
    } else {
      out.push(lambda * x + (1 - lambda) * out[i - 1]!);
    }
  });
  return out;
}

/** EWMA_N của ngày cuối chuỗi; `null` khi chuỗi rỗng. */
export function ewmaLast(values: readonly number[], n: number): number | null {
  return ewmaSeries(values, n).at(-1) ?? null;
}
