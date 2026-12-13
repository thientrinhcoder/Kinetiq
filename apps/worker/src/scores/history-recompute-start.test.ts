import type { Database } from "@kinetiq/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recomputeHistoryKey, type JobSender } from "../queues.js";
import { startHistoryRecompute } from "./history-recompute.js";

const store = vi.hoisted(() => ({
  range: { from: "2026-10-17", to: "2026-12-13" } as { from: string; to: string } | null,
  scoreCount: 0,
}));

vi.mock("./history-store.js", () => ({
  readDataDayRange: async () => store.range,
  countScoresAtVersion: async () => store.scoreCount,
}));

const db = {} as Database;
const USER = "00000000-0000-4000-8000-000000000001";

function fakeBoss() {
  const sent: { name: string; data: Record<string, unknown>; id: string }[] = [];
  const used = new Set<string>();
  const boss = {
    send: vi.fn(async (name: string, data: Record<string, unknown>, options: { id: string }) => {
      if (used.has(options.id)) return null;
      used.add(options.id);
      sent.push({ name, data, id: options.id });
      return options.id;
    }),
  } as unknown as JobSender;
  return { boss, sent };
}

beforeEach(() => {
  store.range = { from: "2026-10-17", to: "2026-12-13" };
  store.scoreCount = 0;
});

describe("startHistoryRecompute", () => {
  it("người chưa có điểm ở phiên bản này thì xếp lượt từ ngày dữ liệu đầu, không có requestId", async () => {
    const { boss, sent } = fakeBoss();
    const outcome = await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0" });
    expect(outcome).toMatchObject({ action: "started", from: "2026-10-17", to: "2026-12-13", batches: 5 });
    expect(sent[0]?.data).toEqual({ userId: USER, algoVersion: "1.6.0", cursorDate: "2026-10-17", toDate: "2026-12-13" });
  });

  it("người đã có điểm ở phiên bản này thì bỏ qua, trừ khi force", async () => {
    store.scoreCount = 3;
    const { boss, sent } = fakeBoss();
    expect(await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0" })).toEqual({
      userId: USER,
      action: "skipped",
      reason: "has-scores",
    });
    expect(sent).toHaveLength(0);
    const forced = await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true });
    expect(forced.action).toBe("started");
  });

  it("force sau lượt khởi động cùng khoảng ngày vẫn xếp được lượt mới (khoá có requestId)", async () => {
    const { boss, sent } = fakeBoss();
    expect((await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0" })).action).toBe("started");
    // Cùng khoảng ngày, không force: trùng khoá nên không xếp lại.
    expect((await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0" })).action).toBe("exists");
    store.scoreCount = 10;
    const forced = await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true, requestId: "lan-2" });
    expect(forced.action).toBe("started");
    expect(sent).toHaveLength(2);
    expect(sent[1]?.data).toMatchObject({ requestId: "lan-2" });
    expect(sent[1]?.id).not.toBe(sent[0]?.id);
  });

  it("from muộn hơn ngày dữ liệu đầu thì lượt bắt đầu ở from; sớm hơn thì giữ ngày dữ liệu đầu", async () => {
    const { boss, sent } = fakeBoss();
    const late = await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true, from: "2026-11-20", requestId: "a" });
    expect(late).toMatchObject({ action: "started", from: "2026-11-20", to: "2026-12-13", batches: 2 });
    expect(sent[0]?.data).toMatchObject({ cursorDate: "2026-11-20" });
    const early = await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true, from: "2026-01-01", requestId: "b" });
    expect(early).toMatchObject({ from: "2026-10-17" });
  });

  it("from sau ngày dữ liệu muộn nhất hoặc chưa có dữ liệu thì bỏ qua, không xếp gì", async () => {
    const { boss, sent } = fakeBoss();
    expect(await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true, from: "2026-12-20" })).toEqual({
      userId: USER,
      action: "skipped",
      reason: "no-data-days",
    });
    store.range = null;
    expect((await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true })).action).toBe("skipped");
    expect(sent).toHaveLength(0);
  });

  it("force không kèm requestId tự sinh mã từ thời điểm xếp, nên hai lần force ở hai thời điểm có khoá khác nhau", async () => {
    vi.useFakeTimers();
    try {
      const { boss, sent } = fakeBoss();
      vi.setSystemTime(new Date("2026-12-13T02:00:00Z"));
      await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true });
      vi.setSystemTime(new Date("2026-12-13T02:05:00Z"));
      await startHistoryRecompute(db, boss, { userId: USER, algoVersion: "1.6.0", force: true });
      expect(sent).toHaveLength(2);
      expect(recomputeHistoryKey(sent[0]!.data as never)).toContain("2026-12-13T02:00:00.000Z");
    } finally {
      vi.useRealTimers();
    }
  });
});
