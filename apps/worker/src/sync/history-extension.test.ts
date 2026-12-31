import { beforeEach, describe, expect, it, vi } from "vitest";
import { runHistoryExtensionPart } from "./history-extension.js";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  open: 0,
  sync: vi.fn(),
  record: vi.fn(),
  claim: vi.fn(),
  schedule: vi.fn(),
  failed: vi.fn(),
  recompute: vi.fn(),
}));

vi.mock("@kinetiq/db", async (original) => ({
  ...(await original<object>()),
  withUserContext: async (_db: unknown, _ctx: unknown, fn: (tx: { id: number }) => Promise<unknown>) => fn({ id: ++h.open }),
  readHistoryExtension: async () => h.state,
  closeInterruptedBackfillRuns: async () => 0,
  hasWearDataBetween: async () => true,
  claimHistoryExtension: h.claim,
  recordHistoryExtensionChunk: h.record,
  scheduleHistoryExtension: h.schedule,
  markHistoryExtensionFailed: h.failed,
}));
vi.mock("./sync-user.js", () => ({ syncUser: h.sync }));
vi.mock("../scores/history-recompute.js", () => ({ enqueueHistoryRecompute: h.recompute }));

describe("tính lại xếp trong transaction kết thúc phần", () => {
  const running = {
    status: "running", revision: 3, windowFrom: "2026-11-01", windowTo: "2026-12-03", nextChunkTo: "2026-11-14",
    chunkDays: 7, daysLoaded: 19, daysTotal: 33, failures: 0,
  };
  const boss = { send: vi.fn(async () => "job-kế") };
  const run = { jobId: "job-1", retried: false, algoVersion: "1.8.0" };
  const part = (over = {}) =>
    runHistoryExtensionPart({} as never, boss, { userId: "u1", source: "garmin", revision: 3, maxChunks: 1 }, { ...run, ...over });
  const txOf = (fn: typeof h.record) => (fn.mock.calls[0]![0] as { id: number }).id;

  beforeEach(() => {
    vi.clearAllMocks();
    h.state = { ...running, status: "pending" };
    h.claim.mockResolvedValue(running);
    h.sync.mockResolvedValue({ status: "succeeded", runId: "r1" });
    h.recompute.mockResolvedValue("job-tính-lại");
    h.schedule.mockResolvedValue({ ...running, status: "pending", nextChunkTo: "2026-11-07" });
    h.record.mockResolvedValue({ ...running, nextChunkTo: "2026-11-07" });
  });

  it.each([
    ["done", { ...running, status: "done", nextChunkTo: null }, "done"],
    ["người dùng tạm dừng", { ...running, status: "paused", revision: 4 }, "stopped"],
    ["điểm dừng đã đổi", null, "stopped"],
  ])("khúc cuối %s: cùng transaction ghi điểm dừng", async (_name, recorded, status) => {
    h.record.mockResolvedValue(recorded);
    expect(await part()).toMatchObject({ status, recomputeJobId: "job-tính-lại" });
    expect(h.recompute).toHaveBeenCalledTimes(1);
    expect(txOf(h.recompute)).toBe(txOf(h.record));
    expect(h.recompute.mock.calls[0]![2]).toMatchObject({ from: "2026-11-08", requestId: "extend:job-1" });
  });
  it("hết số khúc của phần: cùng transaction hẹn đêm sau, không xếp sau mỗi khúc", async () => {
    expect(await part()).toMatchObject({ status: "scheduled" });
    expect(h.recompute).toHaveBeenCalledTimes(1);
    expect(txOf(h.recompute)).toBe(txOf(h.schedule));
  });
  it("key hết hạn sau một khúc đã xong: cùng transaction đánh dấu failed", async () => {
    h.state = running;
    h.sync.mockResolvedValue({ status: "failed", errorCode: "KEY_EXPIRED", errorMessage: "hết hạn", runId: "r2" });
    expect(await part()).toMatchObject({ status: "failed" });
    expect(txOf(h.recompute)).toBe(txOf(h.failed));
    expect(h.recompute.mock.calls[0]![2]).toMatchObject({ from: "2026-11-15" });
  });
  it("worker chết sau khi người dùng tạm dừng: job thử lại không gọi nguồn nhưng xếp tính lại phần đã nạp", async () => {
    h.state = { ...running, status: "paused", revision: 4 };
    h.claim.mockResolvedValue(null);
    expect(await part({ retried: true })).toEqual({ status: "stale", recomputeJobId: "job-tính-lại" });
    expect(h.sync).not.toHaveBeenCalled();
    expect(h.recompute.mock.calls[0]![2]).toMatchObject({ from: "2026-11-15" });
  });
  it("job cũ chưa từng chạy: bỏ qua, không tính lại", async () => {
    h.claim.mockResolvedValue(null);
    expect(await part()).toEqual({ status: "stale", recomputeJobId: null });
    expect(h.recompute).not.toHaveBeenCalled();
  });
});


describe("runHistoryExtensionPart", () => {
  it.todo("phần đầu 4 khúc: kéo 08/11–14/11, 01/11–07/11, 25/10–31/10, 18/10–24/10, rồi pending tới 23:00 đêm đó");
  it.todo("mỗi khúc một dòng sync_runs trigger history; không xếp recompute-scores, cuối phần chỉ một chuỗi recompute-history");
  it.todo("tới ngày cũ nhất người dùng chọn: done, không hẹn thêm phần nào");
  it.todo("nguồn trống 28 ngày liền: done với source_exhausted, không gọi nguồn cho các ngày cũ hơn");
  it.todo("người dùng tạm dừng giữa khúc: khúc đó ghi xong, không có khúc mới, không hẹn phần kế");
  it.todo("job của revision cũ: trả stale, không gọi nguồn lần nào");
  it.todo("worker bị giết giữa khúc: job được thử lại, dòng sync_runs dở bị đóng, kéo lại đúng khúc đó, không trùng dữ liệu");
});

describe("lỗi nguồn khi nạp thêm", () => {
  it.todo("429 kèm Retry-After 120 lúc 14:00: pending, hẹn đêm kế tiếp, lời chờ tiếng Việt, failures 1, điểm dừng không đổi");
  it.todo("429 lúc 01:00: chờ 30 phút rồi chạy tiếp ngay trong đêm");
  it.todo("Retry-After dài hơn thời gian lùi thì chờ đúng Retry-After");
  it.todo("sáu lỗi tạm liền nhau: failed với lời mời bấm Nạp tiếp vào ngày khác");
  it.todo("key hết hạn hoặc đã ngắt kết nối: failed ngay với lời của lần đồng bộ, không gọi lại nguồn");
});
