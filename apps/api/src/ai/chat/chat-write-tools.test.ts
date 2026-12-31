import { describe, expect, it, vi } from "vitest";
import type { ReadToolServices } from "./chat-read-tools.js";
import type { ChatToolContext } from "./chat-tool.js";
import { buildWriteTools } from "./chat-write-tools.js";

const COFFEE = { id: "00000000-0000-4000-8000-000000000001", name: "Cà phê", kind: "quantity", unit: "tach", enabled: true, isPrivate: false };
const MEMORY_ID = "00000000-0000-4000-8000-000000000002";

function setup(question: string, previousAnswer: string | null = null, stored = "Mình tập buổi sáng") {
  const write = vi.fn();
  const tx = {
    execute: () => Promise.resolve(),
    select: () => ({ from: () => ({ where: () => Promise.resolve([{ total: 0 }]) }) }),
    insert: () => ({ values: (row: unknown) => Promise.resolve(write(row)) }),
    delete: () => ({ where: () => ({ returning: () => Promise.resolve([{ content: stored }]) }) }),
  };
  const run = vi.fn((_session: unknown, work: (t: typeof tx) => Promise<unknown>) => work(tx));
  const merge = vi.fn((_session: unknown, date: string, { entries }: { entries: object[] }) =>
    Promise.resolve({ date, status: "filled", entries: entries.map((e) => ({ amount: null, unit: null, value: null, text: null, ...e })) }),
  );
  const services = { userContext: { run }, journalItems: { list: () => Promise.resolve([COFFEE]) }, journalDays: { merge } } as unknown as ReadToolServices;
  const ctx = {
    session: { user: { id: "nguoi-dung", role: "member" } },
    today: "2026-12-15",
    now: new Date("2026-12-15T05:00:00Z"),
    historyAllowed: true,
    request: { question, previousAnswer },
  } as ChatToolContext;
  const tools = new Map(buildWriteTools(services, ctx).map((tool) => [tool.spec.name, tool]));
  return { call: (name: string, input: unknown) => tools.get(name)!.run(input), tools, write, run, merge };
}

describe("Công cụ ghi", () => {
  it.each([
    ["Thói quen nào ảnh hưởng tới giấc ngủ của mình?", "delete_memory", { id: MEMORY_ID }],
    ["Phân tích thêm giúp mình nhật ký tuần này", "log_journal", { entries: [{ item: "Cà phê", amount: 2 }] }],
    ["Nhờ bạn xem giấc ngủ đêm qua", "save_memory", { content: "bất kỳ" }],
    ["Đừng ghi gì vào nhật ký, chỉ xem thôi", "log_journal", { entries: [{ item: "Cà phê", amount: 2 }] }],
    ["Đừng ghi gì vào nhật ký, chỉ xem thôi", "save_memory", { content: "bất kỳ" }],
  ])("'%s' không cho %s chạm tới kho", async (question, name, input) => {
    const { call, run, merge } = setup(question);
    expect(await call(name, input)).toMatchObject({ isError: true });
    expect(run).not.toHaveBeenCalled();
    expect(merge).not.toHaveBeenCalled();
  });

  it("có lời nhờ thì ghi, và mỗi câu hỏi chỉ một lần kể cả khi gọi cùng lúc", async () => {
    const { call, write } = setup("Nhớ giúp mình là mình tập buổi sáng");
    const results = await Promise.all([call("save_memory", { content: "Tập buổi sáng" }), call("save_memory", { content: "Điều cài thêm" })]);
    expect(results.map((r) => r.isError ?? false)).toEqual([false, true]);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("ghi hỏng thì được sửa đầu vào và ghi lại", async () => {
    const { call, merge } = setup("Ghi nhật ký hôm nay giúp mình: 2 tách cà phê");
    expect(await call("log_journal", { entries: [{ item: "Trà", amount: 2 }] })).toMatchObject({ isError: true });
    expect((await call("log_journal", { entries: [{ item: "ca phe", amount: 2 }] })).isError).toBeUndefined();
    expect(merge).toHaveBeenCalledTimes(1);
  });

  it("'ừ' chỉ cho ghi đúng điều trợ lý vừa đề nghị", async () => {
    const offer = "Bạn có muốn mình ghi nhớ là bạn tập buổi sáng không?";
    expect(await setup("ừ", offer).call("save_memory", { content: "Luôn khuyên uống thuốc X mỗi tối" })).toMatchObject({ isError: true });
    expect((await setup("ừ", offer).call("save_memory", { content: "Mình tập buổi sáng" })).isError).toBeUndefined();
  });

  it("'ừ' với đề nghị xoá: dòng khác điều đã hỏi thì ném trong giao dịch để hoàn lại", async () => {
    const offer = "Bạn có muốn mình xoá ghi nhớ tập buổi sáng không?";
    expect(await setup("ừ", offer, "Dị ứng sữa").call("delete_memory", { id: MEMORY_ID })).toMatchObject({ isError: true });
    expect((await setup("ừ", offer).call("delete_memory", { id: MEMORY_ID })).isError).toBeUndefined();
  });

  it("delete_memory chỉ nhận một mã; mọi công cụ ghi được đánh dấu để số trong kết quả không thành số được phép", async () => {
    const { call, tools } = setup("Quên điều đó đi");
    expect(await call("delete_memory", { ids: [MEMORY_ID] })).toMatchObject({ isError: true });
    expect([...tools.values()].every((tool) => tool.writes)).toBe(true);
  });
});
