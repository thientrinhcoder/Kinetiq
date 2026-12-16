import type { SyncTarget } from "@kinetiq/db";
import { describe, expect, it } from "vitest";
import {
  dueMorningSlots,
  fixedSlotJobs,
  isFixedSlotInstant,
  MORNING_CATCH_UP_MINUTES,
  MORNING_LEAD_MINUTES,
  morningSlotFor,
  nominalFixedSlot,
  plannedJobKey,
  plannedSlotsForDay,
  zonedInstant,
} from "./slots.js";

const target = (userId: string, morningTime: string): SyncTarget => ({ userId, source: "garmin", morningTime });
/** Thời điểm giờ Việt Nam `2026-12-09T06:25:03` → Date. */
const vn = (local: string): Date => new Date(`${local}+07:00`);

describe("worker: mốc đồng bộ theo lịch (hàm thuần)", () => {
  it("đồng bộ buổi sáng chạy đúng giờ morning_time; nhịp bù tối đa 15 phút", () => {
    expect(MORNING_LEAD_MINUTES).toBe(0);
    expect(MORNING_CATCH_UP_MINUTES).toBe(15);
  });

  it("zonedInstant('2026-12-09', '06:00') bằng 2026-12-08T23:00:00Z", () => {
    expect(zonedInstant("2026-12-09", "06:00").toISOString()).toBe("2026-12-08T23:00:00.000Z");
  });

  it("morningSlotFor: giờ 06:25 cho mốc 06:25 cùng ngày; giờ có giây tính tới phút", () => {
    expect(morningSlotFor("06:25", "2026-12-09").getTime()).toBe(vn("2026-12-09T06:25:00").getTime());
    expect(morningSlotFor("06:25:45", "2026-12-09").getTime()).toBe(vn("2026-12-09T06:25:00").getTime());
    expect(morningSlotFor("00:10", "2026-12-09").getTime()).toBe(vn("2026-12-09T00:10:00").getTime());
  });

  it("plannedSlotsForDay: người giờ 06:25 có 7 job: 02:00, 06:00, 06:25 (morning), 10:00, 14:00, 18:00, 22:00", () => {
    const planned = plannedSlotsForDay([target("u1", "06:25:00")], "2026-12-09");
    expect(planned.map((p) => `${p.slot.slice(11, 16)} ${p.trigger}`)).toEqual([
      "02:00 schedule",
      "06:00 schedule",
      "06:25 morning",
      "10:00 schedule",
      "14:00 schedule",
      "18:00 schedule",
      "22:00 schedule",
    ]);
  });

  it("plannedSlotsForDay: giờ 06:00 trùng mốc cố định thì gộp, người đó còn 6 job; danh sách rỗng trả rỗng", () => {
    expect(plannedSlotsForDay([target("u1", "06:00")], "2026-12-09")).toHaveLength(6);
    expect(plannedSlotsForDay([], "2026-12-09")).toEqual([]);
  });

  it("plannedSlotsForDay: hai người cho 14 job, sắp theo người rồi theo mốc", () => {
    const planned = plannedSlotsForDay([target("u2", "07:00"), target("u1", "06:25")], "2026-12-09");
    expect(planned).toHaveLength(14);
    expect(planned.slice(0, 7).every((p) => p.userId === "u1")).toBe(true);
    expect(planned.find((p) => p.userId === "u2" && p.trigger === "morning")?.slot).toBe("2026-12-09T07:00+07:00");
  });

  it("dueMorningSlots: nhịp 06:25:03 trả mốc 06:25 cho người giờ 06:25, không trả người giờ 07:00", () => {
    const due = dueMorningSlots([target("u1", "06:25:00"), target("u2", "07:00:00")], vn("2026-12-09T06:25:03"));
    expect(due).toEqual([{ userId: "u1", source: "garmin", slot: "2026-12-09T06:25+07:00", trigger: "morning" }]);
  });

  it("dueMorningSlots: nhịp 06:24 chưa trả; 06:39 vẫn trả (nhịp bù), 06:40 thì không", () => {
    const targets = [target("u1", "06:25")];
    expect(dueMorningSlots(targets, vn("2026-12-09T06:24:59"))).toEqual([]);
    expect(dueMorningSlots(targets, vn("2026-12-09T06:39:30"))).toHaveLength(1);
    expect(dueMorningSlots(targets, vn("2026-12-09T06:40:00"))).toEqual([]);
  });

  it("biên: giờ 23:55 được nhịp bù 00:05 hôm sau gửi với mốc của hôm trước", () => {
    const due = dueMorningSlots([target("u1", "23:55")], vn("2026-12-10T00:05:00"));
    expect(due.map((d) => d.slot)).toEqual(["2026-12-09T23:55+07:00"]);
  });

  it("dueMorningSlots: giờ 06:00 không có job morning ở nhịp 06:00 vì job mốc cố định đã lo", () => {
    expect(dueMorningSlots([target("u1", "06:00")], vn("2026-12-09T06:00:03"))).toEqual([]);
  });

  it("isFixedSlotInstant: 06:00 và 22:00 là mốc cố định; 06:25 và 06:00:30 thì không", () => {
    expect(isFixedSlotInstant(vn("2026-12-09T06:00:00"))).toBe(true);
    expect(isFixedSlotInstant(vn("2026-12-09T22:00:00"))).toBe(true);
    expect(isFixedSlotInstant(vn("2026-12-09T06:25:00"))).toBe(false);
    expect(isFixedSlotInstant(vn("2026-12-09T06:00:30"))).toBe(false);
  });

  it("nominalFixedSlot: 06:00:03 cho 06:00 cùng ngày; job bù mốc 22:00 lúc 00:30 cho 22:00 hôm trước", () => {
    expect(nominalFixedSlot(vn("2026-12-09T06:00:03"), "06:00").getTime()).toBe(vn("2026-12-09T06:00:00").getTime());
    expect(nominalFixedSlot(vn("2026-12-10T00:30:00"), "22:00").getTime()).toBe(vn("2026-12-09T22:00:00").getTime());
  });

  it("fixedSlotJobs gắn cùng mốc cho mọi người; plannedJobKey phân biệt job morning", () => {
    const jobs = fixedSlotJobs([target("u1", "06:25"), target("u2", "07:00")], vn("2026-12-09T10:00:00"));
    expect(jobs.map((j) => [j.userId, j.slot, j.trigger])).toEqual([
      ["u1", "2026-12-09T10:00+07:00", "schedule"],
      ["u2", "2026-12-09T10:00+07:00", "schedule"],
    ]);
    expect(plannedJobKey({ userId: "u1", slot: "2026-12-09T06:25+07:00", trigger: "morning" })).toMatch(/:morning$/);
    expect(plannedJobKey({ userId: "u1", slot: "2026-12-09T10:00+07:00", trigger: "schedule" })).not.toMatch(/:morning$/);
  });

  it("lỗi: ngày sai, giờ sai hoặc mốc không hợp lệ thì ném lỗi tiếng Việt", () => {
    expect(() => plannedSlotsForDay([], "2026-02-30")).toThrow("Ngày không hợp lệ");
    expect(() => plannedSlotsForDay([], "09/12/2026")).toThrow("Ngày không hợp lệ");
    expect(() => morningSlotFor("24:00", "2026-12-09")).toThrow("Giờ không hợp lệ");
    expect(() => morningSlotFor("7:00", "2026-12-09")).toThrow("Giờ không hợp lệ");
    expect(() => nominalFixedSlot(new Date(Number.NaN), "06:00")).toThrow("Mốc không hợp lệ");
    expect(() => dueMorningSlots([], new Date(Number.NaN))).toThrow("Mốc không hợp lệ");
  });
});
