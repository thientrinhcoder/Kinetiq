import { describe, expect, it } from "vitest";
import { hrZoneTimes, zone2PlusMinutes } from "./hr-zone-minutes";

// Số thật của tổng kết tối 07/12/2026 (buổi Boxing 18:24).
const boxing = { z1: 8, z2: 21, z3: 17, z4: 14, z5: 7 };

describe("hrZoneTimes", () => {
  it("đổi z1–z5 thành năm hàng theo thứ tự vùng", () => {
    expect(hrZoneTimes(boxing)).toEqual([
      { zone: 1, minutes: 8 },
      { zone: 2, minutes: 21 },
      { zone: 3, minutes: 17 },
      { zone: 4, minutes: 14 },
      { zone: 5, minutes: 7 },
    ]);
  });

  it("vắng, null hoặc toàn 0 thì trả null để ẩn thanh vùng", () => {
    expect(hrZoneTimes(undefined)).toBeNull();
    expect(hrZoneTimes(null)).toBeNull();
    expect(hrZoneTimes({ z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 })).toBeNull();
  });
});

describe("zone2PlusMinutes", () => {
  it("cộng vùng 2 tới 5, bỏ vùng 1", () => {
    expect(zone2PlusMinutes(boxing)).toBe(59);
    expect(zone2PlusMinutes({ z1: 25, z2: 0, z3: 0, z4: 0, z5: 0 })).toBe(0);
  });

  it("không có số vùng thì null", () => {
    expect(zone2PlusMinutes(undefined)).toBeNull();
    expect(zone2PlusMinutes(null)).toBeNull();
  });
});
