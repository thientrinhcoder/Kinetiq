import { describe, expect, it } from "vitest";
import { TEST_TOLERANCE } from "./params/v1.js";
import { targetStrain } from "./target-strain.js";

const close = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(TEST_TOLERANCE.strain);

describe("Strain mục tiêu (Spec §6.5)", () => {
  it("test vector §13: Recovery 76, ACWR 0,82 → tâm 13,1, khoảng 11,6–14,6", () => {
    const r = targetStrain({ recovery: 76, acwr: 0.82, sickJournal: false, illnessSigns: false });
    expect(r).not.toBeNull();
    close(r!.center, 13.1);
    close(r!.range.min, 11.6);
    close(r!.range.max, 14.6);
    expect(r!.cap).toBeNull();
  });

  it("không có Recovery thì trả null", () => {
    expect(targetStrain({ recovery: null, acwr: 1, sickJournal: false, illnessSigns: false })).toBeNull();
  });

  it.todo("ACWR > 1,3 trừ 2: Recovery 76, ACWR 1,35 → tâm 11,1");
  it.todo("ACWR đúng 1,3 không trừ");
  it.todo("ACWR < 0,8 và Recovery ≥ 67 cộng 1: Recovery 70, ACWR 0,7 → tâm 13,4");
  it.todo("ACWR < 0,8 nhưng Recovery 66,4 (hiển thị 66%) không cộng");
  it.todo("không có ACWR thì không điều chỉnh theo tải");
  it.todo("khoảng giới hạn trong 0–21: Recovery 99, ACWR 0,7 → khoảng tối đa 21");
  it.todo("dải đỏ (Recovery < 34): trần 10, cap = 10");
  it("nhật ký ốm/mệt: trần 8, tâm và cận trên không vượt 8", () => {
    const r = targetStrain({ recovery: 76, acwr: 0.82, sickJournal: true, illnessSigns: false })!;
    expect(r.cap).toBe(8);
    expect(r.center).toBeLessThanOrEqual(8);
    expect(r.range.max).toBe(8);
    expect(r.range.min).toBeLessThanOrEqual(8);
  });
  it.todo("có dấu hiệu sắp ốm: trần 8");
  it.todo("cả dải đỏ và ốm: lấy trần nhỏ hơn là 8");
  it.todo("lỗi: Recovery ngoài 0–100 hoặc ACWR âm ném RangeError tiếng Việt");
});
