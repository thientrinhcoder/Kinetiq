import type { Database } from "@kinetiq/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { processRecomputeScoresJob } from "./recompute-scores.js";

const calls: string[] = [];
const stressMock = vi.fn();
const scoresMock = vi.fn();

vi.mock("../derived/recompute-user-derived.js", () => ({
  recomputeUserStress: (...args: unknown[]) => {
    calls.push("stress");
    return stressMock(...args);
  },
}));
vi.mock("../scores/recompute-user-scores.js", () => ({
  recomputeUserScores: (...args: unknown[]) => {
    calls.push("scores");
    return scoresMock(...args);
  },
}));

const db = {} as Database;
const now = new Date("2026-12-13T05:00:00Z");
const stressResult = { range: null, stress: { written: 1, deleted: 0, days: 1 }, energy: { written: 0, deleted: 0, days: 0 }, invalid: [] };

beforeEach(() => {
  calls.length = 0;
  stressMock.mockReset().mockResolvedValue(stressResult);
  scoresMock.mockReset().mockResolvedValue({ recomputedDays: 2, savedRows: 8, deletedRows: 0 });
});

describe("processRecomputeScoresJob: Căng thẳng trước điểm", () => {
  const job = { userId: "u-lan", dates: ["2026-12-11", "2026-12-12"] };

  it("tính Căng thẳng của các ngày trong job trước, rồi mới tính điểm (Sẵn sàng tập đọc Căng thẳng D − 1)", async () => {
    const result = await processRecomputeScoresJob(db, job, now);
    expect(calls).toEqual(["stress", "scores"]);
    expect(stressMock).toHaveBeenCalledWith(db, { userId: "u-lan", dates: job.dates }, { now });
    expect(scoresMock).toHaveBeenCalledWith(db, { userId: "u-lan", dates: job.dates });
    expect(result).toEqual({ recomputedDays: 2, savedRows: 8, deletedRows: 0 });
  });

  it("người dùng đã bị xoá: không tính điểm và báo userGone", async () => {
    stressMock.mockResolvedValue({ ...stressResult, userGone: true });
    const result = await processRecomputeScoresJob(db, job, now);
    expect(calls).toEqual(["stress"]);
    expect(result).toEqual({ recomputedDays: 0, savedRows: 0, deletedRows: 0, userGone: true });
  });

  it("tính Căng thẳng lỗi thì ném lại và không tính điểm, để pg-boss thử lại cả job", async () => {
    stressMock.mockRejectedValue(new Error("đọc DB lỗi"));
    await expect(processRecomputeScoresJob(db, job, now)).rejects.toThrow("đọc DB lỗi");
    expect(calls).toEqual(["stress"]);
  });

  it("dữ liệu job sai: ném lỗi trước khi đọc hay ghi bất cứ gì", async () => {
    await expect(processRecomputeScoresJob(db, { userId: "u-lan", dates: [] }, now)).rejects.toThrow();
    await expect(processRecomputeScoresJob(db, { userId: "u-lan", dates: ["12/12/2026"] }, now)).rejects.toThrow();
    expect(calls).toEqual([]);
  });
});

describe("worker: handler recompute-scores", () => {
  it.todo("job { userId, dates: ['2026-11-10', '2026-11-11'] } gọi recomputeUserScores với database.db đúng userId và dates");
  it.todo("log 'xong 2 ngày, ghi N dòng, xoá M dòng' kèm id job, không có số đo sức khoẻ");
  it.todo("lỗi: dữ liệu job thiếu userId, dates rỗng hoặc ngày sai dạng thì ném lỗi để pg-boss đánh dấu failed và thử lại");
  it.todo("lỗi: đọc hoặc ghi DB ném thì handler ghi log lỗi kèm id job rồi ném lại, không nuốt lỗi");
  it.todo("nhiều job trong một lô được xử lý lần lượt; job lỗi dừng lô và ném lỗi");
});

describe("recompute-scores xếp recompute-derived", () => {
  it.todo("tính điểm xong thì xếp recompute-derived cùng userId và cùng ngày");
  it.todo("người dùng đã bị xoá: không xếp recompute-derived");
  it.todo("job điểm chạy lại sau lỗi: id cố định nên không sinh job recompute-derived thứ hai");
});
