import { ZoneGuidanceSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { zoneGuidanceNextWeekLine, zoneGuidanceTodayLine } from "./copy.js";
import { EMPTY_HR_ZONES, sumHrZones } from "./hr-zone-minutes.js";
import { zoneGuidance, zoneSharePct, type ZoneGuidanceInput } from "./zone-guidance.js";

// Vùng tim theo mục tiêu thể lực. Số phút lấy theo tuần thật 07/12–13/12/2026 của người dùng (Garmin, buổi tập).
const input = (over: Partial<ZoneGuidanceInput> = {}): ZoneGuidanceInput => ({
  goal: "maintain",
  zones: { z1: 42, z2: 118, z3: 35, z4: 12, z5: 4 },
  goalMin: 150,
  recoveryZone: "green",
  acwr: 1.05,
  holdBack: false,
  ...over,
});

describe("sumHrZones", () => {
  it("cộng giây từng vùng, phút cường độ là giây vùng 2–5 / 60 làm tròn một lần", () => {
    const totals = sumHrZones([
      [851.902, 1162.999, 279.001, 672.001, 178.999],
      [453.001, 1279.996, 1042.959, 828.004, 442],
    ]);
    expect(totals).toEqual({
      zones: { z1: 22, z2: 41, z3: 22, z4: 25, z5: 10 },
      intensityMin: 98,
    });
  });

  it("bỏ buổi không có số vùng nào; vùng thiếu hay âm trong buổi có số tính là 0", () => {
    expect(sumHrZones([[null, null, null, null, null], [600, null, 120, -5, null]])).toEqual({
      zones: { z1: 10, z2: 0, z3: 2, z4: 0, z5: 0 },
      intensityMin: 2,
    });
  });

  it("không buổi nào có số vùng tim thì null; buổi đi bộ 0 giây mọi vùng vẫn tính là có số", () => {
    expect(sumHrZones([])).toBeNull();
    expect(sumHrZones([[null, null, null, null, null]])).toBeNull();
    expect(sumHrZones([[0, 0, 0, 0, 0]])).toEqual({ zones: EMPTY_HR_ZONES, intensityMin: 0 });
  });
});

describe("zoneSharePct", () => {
  it("phần trăm nguyên theo nhóm vùng 1–2, 3, 4–5; tổng 0 phút thì null", () => {
    expect(zoneSharePct({ z1: 42, z2: 118, z3: 35, z4: 12, z5: 4 })).toEqual({ easy: 76, tempo: 17, hard: 8 });
    expect(zoneSharePct(EMPTY_HR_ZONES)).toBeNull();
    expect(zoneSharePct(null)).toBeNull();
  });
});

describe("zoneGuidance: an toàn quyết định trước", () => {
  it("giữ sức (ốm, cảnh báo, chuỗi Strain cao) → vùng 1, lý do recovery, kể cả dải xanh", () => {
    expect(zoneGuidance(input({ holdBack: true }))).toMatchObject({ focusZone: 1, reason: "recovery" });
  });
  it("dải đỏ → vùng 1", () => {
    expect(zoneGuidance(input({ recoveryZone: "red" }))).toMatchObject({ focusZone: 1, reason: "recovery" });
  });
  it("ACWR 1,31 > 1,3 → vùng 2 lý do load_high, đứng trước dải vàng; đúng 1,3 thì chưa tính là cao", () => {
    expect(zoneGuidance(input({ acwr: 1.31 }))).toMatchObject({ focusZone: 2, reason: "load_high" });
    expect(zoneGuidance(input({ acwr: 1.31, recoveryZone: "yellow" }))).toMatchObject({ reason: "load_high" });
    expect(zoneGuidance(input({ acwr: 1.3 })).reason).not.toBe("load_high");
  });
  it("dải vàng → vùng 2 lý do yellow", () => {
    expect(zoneGuidance(input({ recoveryZone: "yellow" }))).toMatchObject({ focusZone: 2, reason: "yellow" });
  });
});

describe("zoneGuidance: dải xanh chọn nhóm thiếu nhiều nhất", () => {
  it("đầu tuần chưa có phút: thiếu nền nhiều nhất → vùng 2, actualPct null", () => {
    const g = zoneGuidance(input({ zones: null }));
    expect(g).toEqual({
      goal: "maintain",
      targetPct: { easy: 75, tempo: 20, hard: 5 },
      actualPct: null,
      focusZone: 2,
      reason: "base_deficit",
    });
    expect(ZoneGuidanceSchema.parse(g)).toEqual(g);
  });
  it("Duy trì, đã đủ nền 160 phút vùng 1–2 nhưng vùng 3 mới 10 phút → vùng 3", () => {
    const g = zoneGuidance(input({ zones: { z1: 40, z2: 120, z3: 10, z4: 8, z5: 2 } }));
    expect(g).toMatchObject({ focusZone: 3, reason: "tempo_deficit", actualPct: { easy: 89, tempo: 6, hard: 6 } });
  });
  it("Tăng cường, nền đủ, vùng 4–5 thiếu → vùng 4", () => {
    const g = zoneGuidance(input({ goal: "improve", zones: { z1: 40, z2: 100, z3: 8, z4: 4, z5: 0 } }));
    expect(g).toMatchObject({ focusZone: 4, reason: "hard_deficit", targetPct: { easy: 80, tempo: 5, hard: 15 } });
  });
  it("Biohacking cùng phân bố với Tăng cường nhưng vùng cường độ cao là vùng 5 (4 × 4)", () => {
    const g = zoneGuidance(input({ goal: "biohack", zones: { z1: 40, z2: 100, z3: 8, z4: 4, z5: 0 } }));
    expect(g).toMatchObject({ focusZone: 5, reason: "hard_deficit" });
  });
  it("phân bố gần mục tiêu, mọi nhóm thiếu ≤ 10 phút → balanced, giữ vùng 2", () => {
    const g = zoneGuidance(input({ zones: { z1: 30, z2: 85, z3: 28, z4: 6, z5: 2 } }));
    expect(g).toMatchObject({ focusZone: 2, reason: "balanced" });
  });
  it("mục tiêu phút tính trên max(mục tiêu, phút đã tập): tập 300 phút toàn vùng 2 vẫn thiếu vùng 3", () => {
    const g = zoneGuidance(input({ zones: { z1: 0, z2: 300, z3: 0, z4: 0, z5: 0 } }));
    expect(g).toMatchObject({ focusZone: 3, reason: "tempo_deficit", actualPct: { easy: 100, tempo: 0, hard: 0 } });
  });
  it("không xét Hồi phục (tổng kết tuần): chỉ phân bố quyết định", () => {
    const g = zoneGuidance(input({ recoveryZone: null, acwr: null, zones: { z1: 40, z2: 120, z3: 10, z4: 8, z5: 2 } }));
    expect(g.reason).toBe("tempo_deficit");
  });
});

describe("zoneGuidance: lỗi đầu vào", () => {
  it("mục tiêu phút 0 hoặc số lẻ, phút vùng âm, ACWR âm thì ném RangeError", () => {
    expect(() => zoneGuidance(input({ goalMin: 0 }))).toThrow(RangeError);
    expect(() => zoneGuidance(input({ goalMin: 150.5 }))).toThrow(RangeError);
    expect(() => zoneGuidance(input({ zones: { z1: -1, z2: 0, z3: 0, z4: 0, z5: 0 } }))).toThrow(RangeError);
    expect(() => zoneGuidance(input({ acwr: -0.1 }))).toThrow(RangeError);
  });
});

describe("câu vùng tim", () => {
  it("bản sáng nêu nhóm thiếu, phần trăm và vùng ưu tiên", () => {
    const g = zoneGuidance(input({ zones: { z1: 40, z2: 120, z3: 10, z4: 8, z5: 2 } }));
    expect(zoneGuidanceTodayLine(g)).toBe("Mục tiêu Duy trì: vùng 3 tuần này 6%, cần 20%; hôm nay ưu tiên vùng 3");
    const bio = zoneGuidance(input({ goal: "biohack", zones: { z1: 40, z2: 100, z3: 8, z4: 4, z5: 0 } }));
    expect(zoneGuidanceTodayLine(bio)).toBe("Mục tiêu Biohacking: vùng 4–5 tuần này 3%, cần 15%; hôm nay ưu tiên 4 × 4 phút vùng 5");
  });
  it("bản sáng: nhóm đã đủ tỷ lệ nhưng thiếu phút (đầu tuần) thì nói theo số phút mục tiêu, không nói 100% cần 75%", () => {
    const g = zoneGuidance(input({ zones: { z1: 10, z2: 15, z3: 0, z4: 0, z5: 0 } }));
    expect(g).toMatchObject({ reason: "base_deficit", actualPct: { easy: 100, tempo: 0, hard: 0 } });
    expect(zoneGuidanceTodayLine(g)).toBe("Mục tiêu Duy trì: vùng 1–2 chưa đủ 75% số phút mục tiêu tuần; hôm nay ưu tiên vùng 2");
    expect(zoneGuidanceNextWeekLine(g)).toBe("Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 chưa đủ 75% số phút mục tiêu tuần");
  });
  it("bản sáng: lý do an toàn không có dòng; dải vàng nhắc nhẹ; chưa có phút thì bắt đầu bằng vùng 2", () => {
    expect(zoneGuidanceTodayLine(zoneGuidance(input({ holdBack: true })))).toBeNull();
    expect(zoneGuidanceTodayLine(zoneGuidance(input({ acwr: 1.4 })))).toBeNull();
    expect(zoneGuidanceTodayLine(zoneGuidance(input({ recoveryZone: "yellow", goal: "improve" })))).toBe(
      "Mục tiêu Tăng cường: hồi phục vừa nên giữ vùng 2, để buổi nặng cho ngày xanh",
    );
    expect(zoneGuidanceTodayLine(zoneGuidance(input({ zones: null })))).toBe("Mục tiêu Duy trì: tuần này chưa có phút tập, bắt đầu bằng vùng 2");
  });
  it("tổng kết tuần khuyên cho tuần sau", () => {
    const g = zoneGuidance(input({ recoveryZone: null, acwr: null, zones: { z1: 40, z2: 120, z3: 10, z4: 8, z5: 2 } }));
    expect(zoneGuidanceNextWeekLine(g)).toBe("Tuần sau (mục tiêu Duy trì): thêm buổi Z3; Z3 tuần này 6%, cần 20%");
    const balanced = zoneGuidance(input({ recoveryZone: null, acwr: null, zones: { z1: 30, z2: 85, z3: 28, z4: 6, z5: 2 } }));
    expect(zoneGuidanceNextWeekLine(balanced)).toBe("Tuần sau (mục tiêu Duy trì): giữ phân bố vùng tim như tuần này");
    const bio = zoneGuidance(input({ goal: "biohack", recoveryZone: null, acwr: null, zones: { z1: 40, z2: 100, z3: 8, z4: 4, z5: 0 } }));
    expect(zoneGuidanceNextWeekLine(bio)).toBe("Tuần sau (mục tiêu Biohacking): thêm buổi hiệp ngắn Z5; Z4–Z5 tuần này 3%, cần 15%");
    expect(zoneGuidanceNextWeekLine(zoneGuidance(input({ recoveryZone: null, acwr: null, zones: null })))).toBe(
      "Tuần sau (mục tiêu Duy trì): bắt đầu bằng các buổi Z2",
    );
  });
});
