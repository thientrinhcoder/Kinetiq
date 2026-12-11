import { describe, expect, it } from "vitest";
import { computeLoad, loadBand, monotony } from "./load.js";

describe("tải luyện tập (Spec §7)", () => {
  it("EWMA trên chuỗi 8 ngày tính tay: cấp tính 85,7143, mãn tính 75, ACWR 1,1429, chênh 14,29%", () => {
    // TRIMP 8 ngày: 100, 0, 80, 120, 0, 60, 90, 150.
    // EWMA_7: bảy ngày đầu trung bình cộng dồn, ngày 7 = 450 / 7 = 64,285714; ngày 8 = 0,25 × 150 + 0,75 × 64,285714 = 85,714286.
    // EWMA_28: chuỗi ngắn hơn 28 ngày nên là trung bình 8 ngày = 600 / 8 = 75.
    const r = computeLoad([100, 0, 80, 120, 0, 60, 90, 150]);
    expect(r).not.toBeNull();
    expect(r!.acute).toBeCloseTo(85.714286, 5);
    expect(r!.chronic).toBeCloseTo(75, 10);
    expect(r!.acwr).toBeCloseTo(85.714286 / 75, 5);
    expect(r!.diffPct).toBeCloseTo((85.714286 / 75 - 1) * 100, 3);
    expect(r!.band).toBe("optimal");
  });

  it("mãn tính dưới 10 thì mẫu số ACWR lấy sàn 10", () => {
    const r = computeLoad([5]);
    expect(r!.chronic).toBe(5);
    expect(r!.acwr).toBeCloseTo(0.5, 10);
    expect(r!.diffPct).toBeCloseTo(-50, 10);
    expect(r!.band).toBe("decreasing");
  });

  it("biên ACWR: < 0,8 đang giảm; 0,8 và 1,3 tối ưu; 1,5 cao; > 1,5 tăng quá nhanh", () => {
    expect(loadBand(0.7999)).toBe("decreasing");
    expect(loadBand(0.8)).toBe("optimal");
    expect(loadBand(1.3)).toBe("optimal");
    expect(loadBand(1.3001)).toBe("high");
    expect(loadBand(1.5)).toBe("high");
    expect(loadBand(1.5001)).toBe("too_fast");
  });

  it("độ đơn điệu = trung bình 7 ngày cuối / độ lệch chuẩn 7 ngày cuối", () => {
    // 7 ngày cuối: 0, 80, 120, 0, 60, 90, 150; trung bình 500 / 7 = 71,428571;
    // Σ(x − TB)² = 19.285,714; độ lệch chuẩn tổng thể √(19.285,714 / 7) = 52,488581.
    expect(monotony([100, 0, 80, 120, 0, 60, 90, 150])).toBeCloseTo(1.360828, 5);
  });

  it("độ lệch chuẩn bằng 0 thì độ đơn điệu là null", () => {
    expect(monotony([60, 60, 60, 60, 60, 60, 60])).toBeNull();
    expect(monotony([0, 0, 0, 0, 0, 0, 0])).toBeNull();
  });

  it.todo("chuỗi rỗng trả null");
  it.todo("đủ 28 ngày: mãn tính chuyển sang công thức truy hồi từ ngày 29");
  it.todo("ngày không vận động truyền 0 kéo cấp tính xuống nhanh hơn mãn tính");
  it.todo("hiển thị chênh âm: 'Tải 7 ngày thấp hơn 28 ngày 18%'");
  it.todo("độ đơn điệu trên chuỗi ngắn hơn 7 ngày dùng các ngày đã có; 1 ngày trả null");
  it.todo("lỗi: TRIMP âm, NaN hoặc vô hạn ném RangeError tiếng Việt");
  it.todo("lỗi: ACWR âm hoặc không hữu hạn ném RangeError khi xếp nhãn");
});
