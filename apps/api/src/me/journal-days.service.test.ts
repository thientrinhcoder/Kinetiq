import { describe, expect, it, vi } from "vitest";
import type { UserContextService } from "../database/user-context.service.js";
import { entryValues, JournalDaysService } from "./journal-days.service.js";
import type { RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";

const session = { user: { id: "u-a", role: "member" } };
const SICK = "0b9c7a52-3f5e-4d8a-9c41-6e2f1a7b8c90";
const ZINC = "1c9c7a52-3f5e-4d8a-9c41-6e2f1a7b8c91";
const sickItem = { id: SICK, key: "sick", kind: "check", defaultAmount: null, unit: null };
const zincItem = { id: ZINC, key: "zinc", kind: "dose", defaultAmount: 15, unit: "mg" };

describe("entryValues", () => {
  it("dose bỏ trống liều và đơn vị thì lấy mặc định của mục", () => {
    expect(entryValues({ itemId: ZINC }, zincItem)).toEqual({ itemId: ZINC, amount: 15, unit: "mg", value: null, text: null });
    expect(entryValues({ itemId: ZINC, amount: 25 }, zincItem)).toMatchObject({ amount: 25, unit: "mg" });
  });

  it("check không nhận giá trị; quantity bắt buộc amount; scale bắt buộc value; note bắt buộc text", () => {
    expect(typeof entryValues({ itemId: SICK, amount: 1 }, sickItem)).toBe("string");
    const water = { id: ZINC, key: "water", kind: "quantity", defaultAmount: null, unit: "ml" };
    expect(typeof entryValues({ itemId: ZINC }, water)).toBe("string");
    expect(entryValues({ itemId: ZINC, amount: 1500 }, water)).toMatchObject({ amount: 1500, unit: "ml" });
    const mood = { id: ZINC, key: "mood", kind: "scale", defaultAmount: null, unit: null };
    expect(typeof entryValues({ itemId: ZINC }, mood)).toBe("string");
    expect(entryValues({ itemId: ZINC, value: 4 }, mood)).toMatchObject({ value: 4, amount: null });
    const note = { id: ZINC, key: "note", kind: "note", defaultAmount: null, unit: null };
    expect(typeof entryValues({ itemId: ZINC, value: 3 }, note)).toBe("string");
    expect(entryValues({ itemId: ZINC, text: "Ngủ trưa 20 phút" }, note)).toMatchObject({ text: "Ngủ trưa 20 phút" });
  });
});

/** Giao dịch giả: mỗi lần select lấy kết quả kế tiếp trong `selects`; ghi nhận các lần insert. */
function fakeTx(selects: unknown[][]) {
  const queue = [...selects];
  const inserts: unknown[] = [];
  const chain = (result: () => unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ["from", "where", "limit", "for", "orderBy", "innerJoin", "onConflictDoUpdate", "onConflictDoNothing", "set"]) c[m] = () => c;
    c.values = (v: unknown) => {
      inserts.push(v);
      return c;
    };
    c.returning = () => Promise.resolve(result());
    c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => Promise.resolve(result()).then(resolve, reject);
    return c;
  };
  return {
    tx: { select: () => chain(() => queue.shift() ?? []), insert: () => chain(() => []), delete: () => chain(() => []) },
    inserts,
  };
}

function service(selects: unknown[][], now = "2026-12-14T10:00:00+07:00") {
  const { tx, inserts } = fakeTx(selects);
  const userContext = { run: (_s: unknown, fn: (t: unknown) => Promise<unknown>) => fn(tx) } as unknown as UserContextService;
  const sendRecent = vi.fn().mockResolvedValue(undefined);
  const svc = new JournalDaysService(userContext, { sendRecent } as unknown as RecomputeScoresQueueService);
  svc.now = () => new Date(now);
  return { svc, sendRecent, inserts };
}

describe("JournalDaysService", () => {
  it("một request ghi đủ ngày; thêm mục Ốm cho ngày gần đây thì xếp job tính lại trong cùng giao dịch", async () => {
    const { svc, sendRecent, inserts } = service([
      [sickItem, zincItem],
      [],
      [{ status: "filled" }],
      [
        { date: "2026-12-13", itemId: SICK, amount: null, unit: null, value: null, text: null },
        { date: "2026-12-13", itemId: ZINC, amount: 25, unit: "mg", value: null, text: null },
      ],
    ]);
    const day = await svc.put(session, "2026-12-13", { entries: [{ itemId: SICK }, { itemId: ZINC, amount: 25 }] });
    expect(day).toMatchObject({ date: "2026-12-13", status: "filled" });
    expect(day.entries).toHaveLength(2);
    expect(inserts[1]).toEqual([
      { itemId: SICK, amount: null, unit: null, value: null, text: null, userId: "u-a", date: "2026-12-13" },
      { itemId: ZINC, amount: 25, unit: "mg", value: null, text: null, userId: "u-a", date: "2026-12-13" },
    ]);
    expect(sendRecent).toHaveBeenCalledWith("u-a", "journal", expect.any(String), expect.anything(), 28);
  });

  it("trạng thái Ốm không đổi thì không tính lại điểm", async () => {
    const { svc, sendRecent } = service([[zincItem], [], [{ status: "filled" }], []]);
    await svc.put(session, "2026-12-13", { entries: [{ itemId: ZINC }] });
    expect(sendRecent).not.toHaveBeenCalled();
  });

  it("bỏ mục Ốm của ngày quá 28 ngày trước thì không tính lại điểm", async () => {
    const { svc, sendRecent } = service([[{ date: "2026-11-01" }], [{ status: "filled" }], []]);
    await svc.put(session, "2026-11-01", { entries: [] });
    expect(sendRecent).not.toHaveBeenCalled();
  });

  it("xếp job lỗi thì lỗi lan ra để giao dịch rollback", async () => {
    const { svc, sendRecent } = service([[sickItem], [], [{ status: "filled" }], []]);
    sendRecent.mockRejectedValueOnce(new Error("503"));
    await expect(svc.put(session, "2026-12-13", { entries: [{ itemId: SICK }] })).rejects.toThrow("503");
  });

  it("mục đã lưu trữ hoặc của người khác thì 400", async () => {
    const { svc } = service([[]]);
    await expect(svc.put(session, "2026-12-13", { entries: [{ itemId: ZINC }] })).rejects.toMatchObject({ status: 400 });
  });

  it("ngày sau ngày nhật ký hiện tại hoặc lùi quá 60 ngày thì 400; 01:30 vẫn ghi được cho hôm qua", async () => {
    await expect(service([]).svc.put(session, "2026-12-15", { entries: [] })).rejects.toMatchObject({ status: 400 });
    await expect(service([]).svc.put(session, "2026-10-14", { entries: [] })).rejects.toMatchObject({ status: 400 });
    const night = service([[], [{ status: "filled" }], []], "2026-12-15T01:30:00+07:00");
    await expect(night.svc.put(session, "2026-12-15", { entries: [] })).rejects.toMatchObject({ status: 400 });
    await expect(night.svc.put(session, "2026-12-14", { entries: [] })).resolves.toMatchObject({ status: "filled" });
  });

  it("bỏ qua ngày đã điền thì 409", async () => {
    const { svc } = service([[{ status: "filled" }]]);
    await expect(svc.skip(session, "2026-12-13")).rejects.toMatchObject({ status: 409, response: { error: { code: "CONFLICT" } } });
  });

  it("gợi ý chưa có ngày đã điền thì 404", async () => {
    const { svc } = service([[]]);
    await expect(svc.suggestion(session, "2026-12-14")).rejects.toMatchObject({ status: 404 });
  });

  it("chưa có cài đặt thì trả mặc định 22:00, bật tự hiện; cột time đọc ra HH:MM", async () => {
    await expect(service([[]]).svc.getSettings(session)).resolves.toEqual({ reminderTime: "22:00", autoPrompt: true });
    await expect(service([[{ reminderTime: "21:30:00", autoPrompt: false }]]).svc.getSettings(session)).resolves.toEqual({
      reminderTime: "21:30",
      autoPrompt: false,
    });
  });

  it("lời nhắc 07:00 khi hôm qua chưa ghi là thẻ điền bù", async () => {
    const { svc } = service([[], [{ date: "2026-12-14", status: "filled" }]], "2026-12-14T07:00:00+07:00");
    await expect(svc.prompt(session)).resolves.toEqual({ kind: "backfill", date: "2026-12-13" });
  });

  it.todo("ghi lại một ngày thay hết entry cũ, mục không gửi lên thì mất");
  it.todo("gợi ý chép đúng liều đã ghi của ngày gần nhất, bỏ mục đã tắt hoặc đã lưu trữ");
  it.todo("sửa liều mặc định của mục không đổi liều đã lưu ở các ngày cũ");
  it.todo("bỏ qua ngày trống ghi status skipped, gọi lại vẫn skipped; ghi ngày đã bỏ qua thì thành filled");
  it.todo("lịch sử trả ngày chưa có dòng là empty, ngày bỏ qua có entries rỗng");
  it.todo("người khác không đọc, ghi hay bỏ qua được ngày của mình (isolation check)");
});
