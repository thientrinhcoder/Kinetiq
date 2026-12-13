import { describe, expect, it, vi } from "vitest";
import type { UserContextService } from "../database/user-context.service.js";
import { BodyMeasurementsService } from "./body-measurements.service.js";
import type { RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";

const session = { user: { id: "u-a", role: "member" } };
const saved = {
  measureDate: "2026-12-05",
  weightKg: 68.4,
  bodyFatPct: 22.5,
  muscleMassKg: 49.8,
  boneMassKg: null,
  bodyWaterPct: null,
  visceralFat: null,
  metabolicAge: null,
  updatedAt: new Date("2026-12-05T03:00:00.000Z"),
};

/** Giao dịch giả: lần select trả `existing`, insert và delete trả `returned`. */
function fakeTx(existing: Array<{ weightKg: number | null }>, returned: unknown[]) {
  const chain = (result: unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ["from", "where", "limit", "for", "values", "onConflictDoUpdate"]) c[m] = () => c;
    c.returning = () => Promise.resolve(result);
    c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return c;
  };
  return { select: () => chain(existing), insert: () => chain(returned), delete: () => chain(returned) };
}

function service(tx: ReturnType<typeof fakeTx>) {
  const userContext = { run: (_s: unknown, fn: (t: unknown) => Promise<unknown>) => fn(tx) } as unknown as UserContextService;
  const sendRecent = vi.fn().mockResolvedValue(undefined);
  return { svc: new BodyMeasurementsService(userContext, { sendRecent } as unknown as RecomputeScoresQueueService), sendRecent };
}

describe("BodyMeasurementsService", () => {
  it("lần khám mới có cân nặng thì xếp job tính lại điểm", async () => {
    const { svc, sendRecent } = service(fakeTx([], [saved]));
    const result = await svc.upsert(session, "2026-12-05", { weightKg: 68.4, bodyFatPct: 22.5, muscleMassKg: 49.8 });
    expect(result).toMatchObject({ measureDate: "2026-12-05", weightKg: 68.4, updatedAt: "2026-12-05T03:00:00.000Z" });
    // Job ghi trong cùng giao dịch, tính lại từ ngày khám tới hôm nay (ít nhất 28 ngày).
    expect(sendRecent).toHaveBeenCalledWith("u-a", "body", expect.any(String), expect.anything(), expect.any(Number));
    expect(sendRecent.mock.calls[0]?.[4]).toBeGreaterThanOrEqual(28);
  });

  it("sửa lần khám mà cân nặng giữ nguyên (chỉ đổi tỷ lệ mỡ) thì không tính lại điểm", async () => {
    const { svc, sendRecent } = service(fakeTx([{ weightKg: 68.4 }], [saved]));
    await svc.upsert(session, "2026-12-05", { weightKg: 68.4, bodyFatPct: 22.5 });
    expect(sendRecent).not.toHaveBeenCalled();
  });

  it("xoá lần khám có cân nặng thì tính lại; không có lần khám ngày đó thì 404", async () => {
    const withWeight = service(fakeTx([], [{ weightKg: 68.4 }]));
    await withWeight.svc.remove(session, "2026-12-05");
    expect(withWeight.sendRecent).toHaveBeenCalledOnce();

    const missing = service(fakeTx([], []));
    await expect(missing.svc.remove(session, "2026-12-05")).rejects.toMatchObject({ status: 404 });
    expect(missing.sendRecent).not.toHaveBeenCalled();
  });

  it("xếp job lỗi thì lỗi lan ra để giao dịch rollback", async () => {
    const { svc, sendRecent } = service(fakeTx([], [saved]));
    sendRecent.mockRejectedValueOnce(new Error("503"));
    await expect(svc.upsert(session, "2026-12-05", { weightKg: 68.4 })).rejects.toThrow("503");
  });
});
