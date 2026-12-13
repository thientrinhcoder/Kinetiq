import type { Database } from "@kinetiq/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DerivedDataset } from "./derived-compute.js";
import { recomputeUserStress } from "./recompute-user-derived.js";

const store = vi.hoisted(() => ({
  lockUserDerived: vi.fn(),
  readCarryBefore: vi.fn(),
  readFirstSampleDate: vi.fn(),
  loadDerivedDataset: vi.fn(),
  saveStressDays: vi.fn(),
  saveEnergyDays: vi.fn(),
}));
vi.mock("./derived-store.js", () => store);
vi.mock("@kinetiq/db", () => ({
  withUserContext: async (_db: unknown, _ctx: unknown, fn: (tx: unknown) => Promise<unknown>) => fn({}),
}));


describe("recomputeUserStress: Căng thẳng trước điểm", () => {
  const db = {} as Database;
  const now = new Date("2026-12-13T05:00:00Z");
  const empty: DerivedDataset = {
    dataUntil: now,
    profile: { birthYear: 1988, sleepNeedBaseMin: null, hrMaxBpm: 184, hrRestBpm: 55 },
    sleeps: new Map(),
    naps: [],
    activities: [],
    samples: [],
    restingHr: [],
    dailyMaxHr: new Map(),
    recovery: new Map(),
    sleepNeedMin: new Map(),
  };

  beforeEach(() => {
    for (const fn of Object.values(store)) fn.mockReset();
    store.loadDerivedDataset.mockResolvedValue(empty);
    store.saveStressDays.mockResolvedValue({ written: 0, deleted: 0 });
  });

  it("giữ khoá theo người, chỉ ghi Căng thẳng của ngày đổi và ngày sau, không đụng Năng lượng hay số dư", async () => {
    const result = await recomputeUserStress(db, { userId: "u-lan", dates: ["2026-12-11", "2026-12-10"] }, { now });
    expect(store.lockUserDerived).toHaveBeenCalledTimes(1);
    expect(store.loadDerivedDataset).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ begin: "2026-12-10", today: "2026-12-12" }));
    const saved = store.saveStressDays.mock.calls[0]![2] as Map<string, unknown>;
    expect([...saved.keys()]).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(store.saveEnergyDays).not.toHaveBeenCalled();
    expect(store.readCarryBefore).not.toHaveBeenCalled();
    expect(store.readFirstSampleDate).not.toHaveBeenCalled();
    expect(result.energy).toEqual({ written: 0, deleted: 0, days: 0 });
  });

  it("ngày hôm nay: không tính ngày sau hôm nay", async () => {
    await recomputeUserStress(db, { userId: "u-lan", dates: ["2026-12-13"] }, { now });
    const saved = store.saveStressDays.mock.calls[0]![2] as Map<string, unknown>;
    expect([...saved.keys()]).toEqual(["2026-12-13"]);
  });

  it("ngày hoàn toàn trong tương lai: không đọc, không ghi", async () => {
    const result = await recomputeUserStress(db, { userId: "u-lan", dates: ["2026-12-20"] }, { now });
    expect(result.range).toBeNull();
    expect(store.loadDerivedDataset).not.toHaveBeenCalled();
    expect(store.saveStressDays).not.toHaveBeenCalled();
  });

  it("ngày sai dạng: ném RangeError", async () => {
    await expect(recomputeUserStress(db, { userId: "u-lan", dates: ["2026-02-30"] }, { now })).rejects.toThrow(RangeError);
  });
});

// Test case còn lại cho `recomputeUserDerived`. Thân test chưa viết; kiểm chứng bằng manual test 224, 231.
describe("recomputeUserDerived", () => {
  it.todo("chạy trong một transaction có pg_advisory_xact_lock theo người dùng: job thứ hai cùng người chờ job đầu commit");
  it.todo("có số dư trước energyFrom: begin là ngày sau dòng đó; không có: begin là ngày đầu có mẫu nhịp tim");
  it.todo("chưa có mẫu nhịp tim nào: không ghi gì, range null");
  it.todo("đồng bộ 22:00 ngày D, tháo đồng hồ đêm đó, sáng D + 1 job chỉ có ngày D + 1: lượt tính lùi về D, dòng D có atBed, carry D có gapMin 360 và Năng lượng D + 1 khớp lượt tính lại cả hai ngày");
  it.todo("ngày chưa đóng mà lượt tính lùi về cũng được tính lại Căng thẳng; nội dung không đổi thì computed_at giữ nguyên");
  it.todo("full true: bỏ qua số dư đã lưu, tính Căng thẳng mọi ngày và Năng lượng cả chuỗi từ ngày đầu có mẫu");
  it.todo("người dùng bị xoá giữa lúc xếp job và lúc chạy: userGone true, không ném lỗi để không thử lại");
  it.todo("lỗi đọc hoặc ghi: rollback cả lượt, không ghi nửa chừng, ném lại cho pg-boss thử lại");
  it.todo("ngày sai dạng trong stressDates hoặc energyFrom: ném RangeError trước khi mở transaction");
});
