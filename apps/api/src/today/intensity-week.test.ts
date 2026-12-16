import type { ZoneSecondsRow } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import { buildIntensityWeek, mondayOf } from "./intensity-week.js";

const act = (date: string, zoneSeconds: ZoneSecondsRow) => ({ date, zoneSeconds });

// Số giây vùng tim thật của các buổi tuần 07–13/12/2026 (Garmin), cộng một buổi Chủ nhật tuần trước.
const WEEK = [
  act("2026-12-06", [600, 1200, 600, 300, 0]),
  act("2026-12-07", [453.001, 1279.996, 1042.959, 828.004, 442]),
  act("2026-12-08", [272.488, 517.955, 348.951, 241.608, 0]),
  act("2026-12-12", [3466.983, 892.997, 471, 58, 0]),
  act("2026-12-12", [0, 0, 0, 0, 0]),
];

describe("mondayOf", () => {
  it("thứ Hai là chính nó, các ngày trong tuần lùi về thứ Hai, Chủ nhật thuộc tuần trước", () => {
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-11")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
  });

  it("qua ranh giới tháng và năm", () => {
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });
});

describe("buildIntensityWeek", () => {
  it("phút cường độ là giây vùng 2–5 từ Thứ Hai tới ngày xem / 60, làm tròn một lần; kèm phút từng vùng", () => {
    expect(buildIntensityWeek("2026-12-13", 150, WEEK)).toEqual({
      weekStart: "2026-12-07",
      goalMin: 150,
      doneMin: 102,
      zones: { z1: 70, z2: 45, z3: 31, z4: 19, z5: 7 },
    });
  });

  it("chỉ tính tới ngày xem, không cộng buổi tuần trước hay sau ngày xem", () => {
    expect(buildIntensityWeek("2026-12-07", 150, WEEK)).toEqual({
      weekStart: "2026-12-07",
      goalMin: 150,
      doneMin: 60,
      zones: { z1: 8, z2: 21, z3: 17, z4: 14, z5: 7 },
    });
  });

  it("tuần chưa có buổi nào có số vùng tim: 0 phút, không null; buổi thiếu số vùng bị bỏ qua", () => {
    const empty = { weekStart: "2026-12-14", goalMin: 180, doneMin: 0, zones: { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 } };
    expect(buildIntensityWeek("2026-12-14", 180, WEEK)).toEqual(empty);
    expect(buildIntensityWeek("2026-12-14", 180, [act("2026-12-14", [null, null, null, null, null])])).toEqual(empty);
  });

  it("lỗi: mục tiêu phút 0 hoặc số lẻ ném RangeError", () => {
    expect(() => buildIntensityWeek("2026-12-11", 0, WEEK)).toThrow(RangeError);
    expect(() => buildIntensityWeek("2026-12-11", 150.5, WEEK)).toThrow(RangeError);
  });
});
