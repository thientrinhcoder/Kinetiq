import { describe, it } from "vitest";

describe("ewma (Spec §2.3)", () => {
  it.todo("λ_N = 2 / (N + 1): N = 7 cho λ = 0,25, N = 28 cho λ = 2/29");
  it.todo("N ngày đầu là trung bình cộng dồn các ngày đã có; từ ngày thứ N + 1 dùng công thức truy hồi");
  it.todo("chuỗi hằng 120 cho EWMA hằng 120 ở mọi ngày");
  it.todo("ngày không vận động truyền 0 và kéo EWMA xuống, không bị coi là thiếu dữ liệu");
  it.todo("chuỗi ngắn hơn N: mọi giá trị là trung bình cộng dồn");
  it.todo("chuỗi rỗng trả mảng rỗng");
  it.todo("lỗi: N không phải số nguyên dương ném RangeError tiếng Việt");
  it.todo("lỗi: giá trị âm, NaN hoặc vô hạn ném RangeError tiếng Việt kèm vị trí");
});
