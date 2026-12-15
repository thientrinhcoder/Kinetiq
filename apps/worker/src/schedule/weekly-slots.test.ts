import { describe, expect, it } from "vitest";
import { dueWeeklySummaries, weeklySummaryJobKey, weeklySummaryWeekStart, type WeeklySummaryCandidate } from "./weekly-slots.js";

/** Thời điểm giờ Việt Nam `2026-12-13T21:00` → Date. */
const vn = (local: string) => new Date(`${local}:00+07:00`);

const a: WeeklySummaryCandidate = { userId: "user-a", weeklySummaryTime: "21:00:00", hasSummary: false };

describe("weeklySummaryWeekStart", () => {
  it("Chủ nhật 13/12/2026 trả Thứ Hai 07/12; Thứ Bảy và Thứ Hai trả null", () => {
    expect(weeklySummaryWeekStart(vn("2026-12-13T21:00"))).toBe("2026-12-07");
    expect(weeklySummaryWeekStart(vn("2026-12-12T21:00"))).toBeNull();
    expect(weeklySummaryWeekStart(vn("2026-12-14T00:05"))).toBeNull();
  });

  it("biên: 23:30 UTC Thứ Bảy là 06:30 Chủ nhật giờ Việt Nam", () => {
    expect(weeklySummaryWeekStart(new Date("2026-12-12T23:30:00Z"))).toBe("2026-12-07");
  });

  it("lỗi: thời điểm không hợp lệ thì ném lỗi", () => {
    expect(() => weeklySummaryWeekStart(new Date(Number.NaN))).toThrow();
  });
});

describe("dueWeeklySummaries", () => {
  it("Chủ nhật 20:59 chưa sinh, 21:00 sinh", () => {
    expect(dueWeeklySummaries([a], vn("2026-12-13T20:59"))).toEqual([]);
    expect(dueWeeklySummaries([a], vn("2026-12-13T21:00"))).toEqual([{ userId: "user-a", weekStart: "2026-12-07" }]);
  });

  it("Thứ Bảy 21:00 không sinh", () => {
    expect(dueWeeklySummaries([a], vn("2026-12-12T21:00"))).toEqual([]);
  });

  it("đổi giờ đặt thành 20:00 thì sinh lúc 20:00", () => {
    const early = { ...a, weeklySummaryTime: "20:00" };
    expect(dueWeeklySummaries([early], vn("2026-12-13T19:59"))).toEqual([]);
    expect(dueWeeklySummaries([early], vn("2026-12-13T20:00"))).toEqual([{ userId: "user-a", weekStart: "2026-12-07" }]);
  });

  it("worker tắt lúc 21:00, bật lại 21:20 Chủ nhật thì vẫn sinh khi chưa có dòng", () => {
    expect(dueWeeklySummaries([a], vn("2026-12-13T21:20"))).toEqual([{ userId: "user-a", weekStart: "2026-12-07" }]);
  });

  it("đã có tổng kết của tuần thì không sinh lại (chạy hai lần không trùng)", () => {
    expect(dueWeeklySummaries([{ ...a, hasSummary: true }], vn("2026-12-13T21:01"))).toEqual([]);
  });

  it("chưa có dòng cài đặt thì dùng mặc định 21:00", () => {
    const noPrefs = { ...a, weeklySummaryTime: null };
    expect(dueWeeklySummaries([noPrefs], vn("2026-12-13T20:59"))).toEqual([]);
    expect(dueWeeklySummaries([noPrefs], vn("2026-12-13T21:00"))).toHaveLength(1);
  });

  it("biên: sang Thứ Hai 00:05 không bù tuần cũ", () => {
    expect(dueWeeklySummaries([a], vn("2026-12-14T00:05"))).toEqual([]);
  });

  it("biên: giây trong phút không đổi kết quả (nhịp 21:00:45 vẫn tính là 21:00)", () => {
    expect(dueWeeklySummaries([a], new Date("2026-12-13T21:00:45+07:00"))).toHaveLength(1);
  });

  it("nhiều người: chỉ người đã tới giờ đặt", () => {
    const b = { userId: "user-b", weeklySummaryTime: "22:15", hasSummary: false };
    expect(dueWeeklySummaries([a, b], vn("2026-12-13T21:30")).map((d) => d.userId)).toEqual(["user-a"]);
  });

  it("lỗi: giờ đặt sai dạng thì ném lỗi", () => {
    expect(() => dueWeeklySummaries([{ ...a, weeklySummaryTime: "25:00" }], vn("2026-12-13T21:00"))).toThrow();
  });
});

describe("weeklySummaryJobKey", () => {
  it("khoá <user>:<Thứ Hai>:weekly", () => {
    expect(weeklySummaryJobKey("user-a", "2026-12-07")).toBe("user-a:2026-12-07:weekly");
  });
  it("lỗi: thiếu userId thì ném lỗi", () => {
    expect(() => weeklySummaryJobKey(" ", "2026-12-07")).toThrow();
  });
});
