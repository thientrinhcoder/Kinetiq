import { describe, expect, it } from "vitest";
import type { UserContextService } from "../database/user-context.service.js";
import { JournalItemsService } from "./journal-items.service.js";

const session = { user: { id: "u-a", role: "member" } };
const ITEM = "0b9c7a52-3f5e-4d8a-9c41-6e2f1a7b8c90";

const zinc = {
  id: ITEM,
  key: "zinc",
  name: "Kẽm",
  category: "supplement",
  kind: "dose",
  defaultAmount: 15,
  unit: "mg",
  enabled: false,
  isPrivate: false,
  sortOrder: 0,
  archivedAt: null,
};
const custom = { ...zinc, key: null, name: "Sắt", defaultAmount: 30 };

/** Giao dịch giả: mỗi lần select lấy kết quả kế tiếp trong `selects`; update trả lại giá trị đã `set` gộp với dòng. */
function fakeTx(selects: unknown[][], row: Record<string, unknown>) {
  const queue = [...selects];
  const updates: Array<Record<string, unknown>> = [];
  const chain = (result: () => unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ["from", "where", "limit", "for", "orderBy", "values", "onConflictDoNothing"]) c[m] = () => c;
    c.set = (values: Record<string, unknown>) => {
      updates.push(values);
      return c;
    };
    c.returning = () => Promise.resolve(result());
    c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => Promise.resolve(result()).then(resolve, reject);
    return c;
  };
  const tx = {
    select: () => chain(() => queue.shift() ?? []),
    update: () => chain(() => [{ ...row, ...updates[updates.length - 1] }]),
    insert: () => chain(() => []),
    execute: () => Promise.resolve({ rows: [] }),
  };
  return { tx, updates };
}

function service(selects: unknown[][], row: Record<string, unknown>) {
  const { tx, updates } = fakeTx(selects, row);
  const userContext = { run: (_s: unknown, fn: (t: unknown) => Promise<unknown>) => fn(tx) } as unknown as UserContextService;
  return { svc: new JournalItemsService(userContext), updates };
}

describe("JournalItemsService", () => {
  it("sửa liều mặc định Kẽm từ 15 mg sang 25 mg", async () => {
    const { svc } = service([[zinc]], zinc);
    await expect(svc.update(session, ITEM, { defaultAmount: 25 })).resolves.toMatchObject({ defaultAmount: 25, unit: "mg" });
  });

  it("mục có sẵn không đổi tên được (400), không đổi kiểu được (400)", async () => {
    await expect(service([[zinc]], zinc).svc.update(session, ITEM, { name: "Kẽm gluconat" })).rejects.toMatchObject({ status: 400 });
    await expect(service([[zinc]], zinc).svc.update(session, ITEM, { kind: "check" })).rejects.toMatchObject({ status: 400 });
  });

  it("mục riêng đã có entry thì không đổi kiểu được (409)", async () => {
    const { svc } = service([[custom], [{ itemId: ITEM }]], custom);
    await expect(svc.update(session, ITEM, { kind: "check" })).rejects.toMatchObject({ status: 409, response: { error: { code: "CONFLICT" } } });
  });

  it("mục riêng chưa có entry đổi sang có/không thì liều và đơn vị cũ tự bỏ", async () => {
    const { svc, updates } = service([[custom], []], custom);
    await svc.update(session, ITEM, { kind: "check", category: "activity" });
    expect(updates[0]).toMatchObject({ kind: "check", category: "activity", defaultAmount: null, unit: null });
  });

  it("đổi sang kiểu số lượng mà mục chưa có đơn vị thì 400", async () => {
    const check = { ...custom, kind: "check", defaultAmount: null, unit: null };
    const { svc } = service([[check], []], check);
    await expect(svc.update(session, ITEM, { kind: "quantity" })).rejects.toMatchObject({ status: 400 });
  });

  it("gửi liều cho mục có/không thì 400", async () => {
    const check = { ...custom, kind: "check", defaultAmount: null, unit: null };
    await expect(service([[check]], check).svc.update(session, ITEM, { defaultAmount: 2 })).rejects.toMatchObject({ status: 400 });
  });

  it("mục không có hoặc của người khác thì 404", async () => {
    await expect(service([[]], zinc).svc.update(session, ITEM, { enabled: true })).rejects.toMatchObject({ status: 404 });
    await expect(service([[]], zinc).svc.archive(session, ITEM)).rejects.toMatchObject({ status: 404 });
  });

  it("xoá mục có sẵn trả 409, mục riêng thì lưu trữ", async () => {
    await expect(service([[zinc]], zinc).svc.archive(session, ITEM)).rejects.toMatchObject({ status: 409, response: { error: { code: "CONFLICT" } } });
    const { svc, updates } = service([[custom]], custom);
    await svc.archive(session, ITEM);
    expect(updates[0]?.archivedAt).toBeInstanceOf(Date);
  });

  it("đủ 60 mục thì thêm mới trả 409", async () => {
    const { svc } = service([[{ total: 60, lastOrder: 59 }]], custom);
    await expect(svc.create(session, { name: "Sắt", category: "supplement", kind: "check" })).rejects.toMatchObject({ status: 409, response: { error: { code: "CONFLICT" } } });
  });

  it("sắp xếp với danh sách thiếu mục thì 400", async () => {
    const other = "1c9c7a52-3f5e-4d8a-9c41-6e2f1a7b8c91";
    const { svc } = service([[{ id: ITEM }, { id: other }]], zinc);
    await expect(svc.reorder(session, { ids: [ITEM] })).rejects.toMatchObject({ status: 400 });
  });

  it.todo("lần đầu mở danh mục tạo đủ 21 mục có sẵn, mở lại không tạo trùng và giữ liều đã sửa");
  it.todo("mục riêng mới nhận sortOrder sau mục cuối cùng");
  it.todo("hai lần thêm cùng lúc khi còn một chỗ thì chỉ một lần thành công");
  it.todo("mục đã lưu trữ không còn trong danh sách nhưng entry cũ vẫn đọc được trong lịch sử");
  it.todo("tắt được mục sick nhưng không lưu trữ được");
});
