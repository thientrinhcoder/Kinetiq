import { describe, expect, it } from "vitest";
import { hrZones } from "./hr-zones.js";

describe("vùng nhịp tim (Spec §8)", () => {
  it("test vector §13: Karvonen HRrest 54, HRmax 184 → vùng 2 là 132–145", () => {
    const r = hrZones({ restingHrBpm: 54, hrMaxBpm: 184, zoneFloorsBpm: null });
    expect(r).not.toBeNull();
    expect(r!.source).toBe("karvonen");
    expect(r!.zones).toHaveLength(5);
    expect(r!.zones[1]).toEqual({ zone: 2, fromBpm: 132, toBpm: 145 });
  });

  it("có vùng Garmin thì dùng vùng Garmin, cận trên vùng 5 là HRmax", () => {
    const r = hrZones({ restingHrBpm: 54, hrMaxBpm: 184, zoneFloorsBpm: [98, 117, 136, 155, 174] });
    expect(r!.source).toBe("garmin");
    expect(r!.zones).toEqual([
      { zone: 1, fromBpm: 98, toBpm: 117 },
      { zone: 2, fromBpm: 117, toBpm: 136 },
      { zone: 3, fromBpm: 136, toBpm: 155 },
      { zone: 4, fromBpm: 155, toBpm: 174 },
      { zone: 5, fromBpm: 174, toBpm: 184 },
    ]);
  });

  it.todo("Karvonen đủ 5 vùng: 119–132, 132–145, 145–158, 158–171, 171–184");
  it.todo("vùng Garmin không tăng dần hoặc ngưỡng vùng 5 ≥ HRmax thì bỏ, dùng Karvonen");
  it.todo("không có vùng Garmin và không có nhịp nghỉ thì trả null");
  it.todo("vùng Garmin dùng được cả khi không có nhịp nghỉ");
  it.todo("Karvonen làm tròn nhịp tới số nguyên gần nhất");
  it.todo("lỗi: HRmax ≤ nhịp nghỉ hoặc không hữu hạn ném RangeError tiếng Việt");
});
