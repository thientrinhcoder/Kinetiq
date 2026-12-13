import type { Database } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { JobSender } from "../queues.js";
import { processRecomputeHistoryJob } from "./history-recompute.js";

const calls: string[] = [];
const stressMock = vi.fn();
const scoresMock = vi.fn();

vi.mock("../derived/recompute-user-derived.js", () => ({
  recomputeUserStress: (...args: unknown[]) => {
    calls.push("stress");
    return stressMock(...args);
  },
}));
vi.mock("./recompute-user-scores.js", () => ({
  recomputeUserScores: (...args: unknown[]) => {
    calls.push("scores");
    return scoresMock(...args);
  },
}));

const stressResult = { range: null, stress: { written: 0, deleted: 0, days: 0 }, energy: { written: 0, deleted: 0, days: 0 }, invalid: [] };

beforeEach(() => {
  calls.length = 0;
  stressMock.mockReset().mockResolvedValue(stressResult);
  scoresMock.mockReset().mockResolvedValue({ recomputedDays: 14, savedRows: 50, deletedRows: 0 });
});

describe("processRecomputeHistoryJob: Căng thẳng trước điểm của mỗi lô", () => {
  const db = {} as Database;
  const sent: string[] = [];
  const boss: JobSender = {
    send: async (queue: string) => {
      sent.push(queue);
      return `job-${sent.length}`;
    },
  } as unknown as JobSender;
  const job = { userId: "u-lan", algoVersion: ALGO_VERSION, cursorDate: "2026-11-01", toDate: "2026-11-30" };
  const options = { currentVersion: ALGO_VERSION, jobId: "hist-1" };

  beforeEach(() => {
    sent.length = 0;
  });

  it("tính Căng thẳng của đúng các ngày trong lô rồi mới tính điểm lô đó", async () => {
    const result = await processRecomputeHistoryJob(db, boss, job, options);
    expect(calls).toEqual(["stress", "scores"]);
    const dates = (stressMock.mock.calls[0]![1] as { dates: string[] }).dates;
    expect(dates[0]).toBe("2026-11-01");
    expect(dates).toHaveLength(14);
    expect(scoresMock.mock.calls[0]![1]).toMatchObject({ dates, algoVersion: ALGO_VERSION });
    expect(result).toMatchObject({ status: "done", last: false });
  });

  it("người dùng đã bị xoá khi tính Căng thẳng: không tính điểm, không xếp lô kế", async () => {
    stressMock.mockResolvedValue({ ...stressResult, userGone: true });
    const result = await processRecomputeHistoryJob(db, boss, job, options);
    expect(calls).toEqual(["stress"]);
    expect(sent).toEqual([]);
    expect(result).toMatchObject({ status: "done", last: true, nextJobId: null, derivedJobId: null });
  });

  it("job của phiên bản khác: bỏ qua, không tính Căng thẳng lẫn điểm", async () => {
    const result = await processRecomputeHistoryJob(db, boss, { ...job, algoVersion: "0.0.1" }, options);
    expect(result.status).toBe("stale");
    expect(calls).toEqual([]);
  });
});

describe("scores: tính lại lịch sử theo lô", () => {
  it.todo("processRecomputeHistoryJob tính một lô 14 ngày qua recomputeUserScores với đúng algoVersion của job");
  it.todo("processRecomputeHistoryJob xếp lô kế tiếp với cursorDate cộng 14 ngày và cùng toDate, sau khi lô này đã ghi xong");
  it.todo("lô cuối (chạm toDate) không xếp lô kế và trả last true");
  it.todo("chạy lại cùng một lô cho cùng dòng scores (băm bảng không đổi) và lần xếp lô kế thứ hai trả null");
  it.todo("điểm của phiên bản khác của cùng người giữ nguyên số dòng và nội dung sau khi chạy hết chuỗi lô");
  it.todo("lỗi: recomputeUserScores ném lỗi thì không xếp lô kế và lỗi được ném lại để pg-boss thử lại đúng lô");
  it.todo("lỗi: xếp lô kế ném lỗi thì ném lại; lần thử lại tính lô đó lần nữa rồi xếp lại lô kế");
  it.todo("lỗi: dữ liệu job sai (thiếu userId, ngày sai dạng) ném lỗi, không đọc DB");
  it.todo("job của phiên bản khác phiên bản worker đang tính trả stale và không ghi dòng nào");
  it.todo("startHistoryRecompute người có ngày dữ liệu 17/10…14/11 và chưa có điểm ở 1.1.0 xếp job { cursorDate 2026-10-17, toDate 2026-11-14 } và báo 2 lô");
  it.todo("startHistoryRecompute người đã có điểm ở phiên bản đó thì bỏ qua (has-scores) trừ khi force");
  it.todo("startHistoryRecompute người chưa có ngày dữ liệu nào thì bỏ qua (no-data-days)");
  it.todo("startHistoryRecompute gọi lần hai cùng khoảng ngày trả exists, không sinh job thứ hai");
  it.todo("startPendingHistoryRecomputes chỉ xét người trong danh sách đồng bộ, mỗi người một lần dù có nhiều nguồn, và lọc theo userId khi có");
  it.todo("lỗi: một người lỗi đọc thì ghi failed cho người đó, người khác vẫn được xếp");
  it.todo("RLS: job của người A chỉ đọc và ghi dòng của A, không đổi dòng nào của B");
});

describe("recompute-history xếp recompute-derived ở lô cuối", () => {
  it.todo("đổi ALGO_VERSION: lô cuối xếp recompute-derived full true, Năng lượng lịch sử đọc Hồi phục của phiên bản mới thay vì mặc định 50");
  it.todo("lô chưa phải cuối, người dùng đã bị xoá hoặc nhãn dev khác ALGO_VERSION: không xếp recompute-derived");
  it.todo("lô cuối chạy lại sau lỗi: id cố định từ id job lô cuối nên không sinh job recompute-derived thứ hai");
});
