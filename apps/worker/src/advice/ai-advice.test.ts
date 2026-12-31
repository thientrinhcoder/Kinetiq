import { AiProviderError, type AiClient, type InsightResult } from "@kinetiq/agent";
import { DEFAULT_AGENT_PROFILE, type DayAdvice } from "@kinetiq/contracts";
import type * as Db from "@kinetiq/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AiAccess } from "../ai/ai-access.js";

/** Bộ đếm và quyền giả thay cho DB: chỉ giữ đúng quy ước của kho (`takeAiUsage` trả `null` khi hết lượt). */
const store = vi.hoisted(() => ({ count: 0, tokens: 0, access: null as unknown, openTransactions: 0 }));

vi.mock("@kinetiq/db", async (original) => ({
  ...(await original<typeof Db>()),
  withUserContext: async (_db: unknown, _user: unknown, run: (tx: unknown) => Promise<unknown>) => {
    store.openTransactions += 1;
    try {
      return await run(tx);
    } finally {
      store.openTransactions -= 1;
    }
  },
  takeAiUsage: async (_tx: unknown, _ref: unknown, limit: number) => (store.count >= limit ? null : (store.count += 1)),
  releaseAiUsage: async () => void (store.count -= 1),
  addAiTokens: async (_tx: unknown, _ref: unknown, usage: { inputTokens: number; outputTokens: number }) =>
    void (store.tokens += usage.inputTokens + usage.outputTokens),
}));
vi.mock("../ai/ai-access.js", () => ({ readAiAccess: async () => store.access }));

const { runInsight, settleInsight } = await import("./ai-advice.js");
type Pending = Parameters<typeof settleInsight>[2];

const query = { from: () => query, where: () => query, for: async () => [] };
const tx = { select: () => query } as never;
const credentials = { provider: "anthropic", model: "claude-sonnet-5-6", apiKey: "khoa-gia", source: "default" } as Pending["credentials"];
const allowed = { ok: true, credentials, historyAllowed: true, limits: { advice: 10 } } as unknown as AiAccess;
const deps = { encryptionKey: Buffer.alloc(32) };
const rules = { window: "evening", headline: "Còn 3,0 Strain nữa", sections: [], safety: [], alerts: [], prescription: null } as unknown as DayAdvice;
const pending: Pending = {
  input: {
    rules,
    limits: { profile: DEFAULT_AGENT_PROFILE, age: 40, hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: null }, sick: false, strainCapReached: false },
    trainingGoal: "Biohacking",
    usualSport: null,
    day: [],
    observations: [],
    activities: [],
    goal: null,
    addressForm: "ban",
    historyAllowed: true,
    history: null,
  },
  credentials,
  usage: { userId: "u1", day: "2026-12-12", kind: "advice" },
  limit: 10,
  inputHash: "h",
};
const REST = { rest: true, sport: "walking", zone: 1, minMinutes: 5, maxMinutes: 5, steps: [], reason: "" };
const usage = { inputTokens: 900, outputTokens: 120 };
const failed = (refundable: boolean): InsightResult => ({ ok: false, reason: "AI_UNAVAILABLE", refundable, usage: refundable ? { inputTokens: 0, outputTokens: 0 } : usage });

beforeEach(() => Object.assign(store, { count: 0, tokens: 0, access: allowed, openTransactions: 0 }));

/** Bộ nối trả chữ có số lạ, nên bộ kiểm loại và muốn viết lại. */
function rejectedClient(onCall: () => void = () => {}) {
  const completeJson = vi.fn(async () => {
    expect(store.openTransactions).toBe(0);
    onCall();
    return { value: { headline: "Nghỉ thôi", sections: [], text: "Tập tới Strain 23 hôm nay.", actions: [], workout: REST, warnings: [] }, usage };
  });
  return { completeJson, client: { provider: "anthropic", model: "claude-sonnet-5-6", completeJson } as unknown as AiClient };
}

describe("runInsight: đọc lại quyền trước lần viết lại", () => {
  it.each([
    ["rút đồng ý", { ok: false, reason: "consent_required" }],
    ["tắt quyền đọc lịch sử", { ...allowed, historyAllowed: false }],
    ["đổi khoá", { ...allowed, credentials: { ...credentials, apiKey: "khoa-khac" } }],
    ["đổi mô hình", { ...allowed, credentials: { ...credentials, model: "claude-opus-5-6" } }],
  ])("%s trong lúc chờ lượt đầu: hãng chỉ nhận dữ liệu một lần", async (_, after) => {
    const { client, completeJson } = rejectedClient(() => (store.access = after));
    const result = await runInsight({} as never, "u1", pending, { ...deps, createClient: () => client });
    expect(result.ok).toBe(false);
    expect(completeJson).toHaveBeenCalledTimes(1);
  });

  it("quyền không đổi: được viết lại một lần, không giữ transaction trong lúc gọi", async () => {
    const { client, completeJson } = rejectedClient();
    await runInsight({} as never, "u1", pending, { ...deps, createClient: () => client });
    expect(completeJson).toHaveBeenCalledTimes(2);
  });
});

describe("settleInsight: tính lượt khi ghi kết quả", () => {
  it("chữ bị loại hay lỗi đã sinh chữ: tính một lượt kèm token; hãng hỏng ngay: không mất lượt", async () => {
    await settleInsight(tx, "u1", pending, failed(false), deps);
    expect(store).toMatchObject({ count: 1, tokens: 1020 });
    await settleInsight(tx, "u1", pending, failed(true), deps);
    expect(store).toMatchObject({ count: 1, tokens: 1020 });
  });

  it("tiến trình bị tắt sau khi gọi hãng: không có lượt treo, job chạy lại chỉ tính một lượt", async () => {
    const client = { provider: "anthropic", model: "m", completeJson: () => Promise.reject(new AiProviderError("AI_UNAVAILABLE", undefined, usage)) };
    const run = () => runInsight({} as never, "u1", pending, { ...deps, createClient: () => client as unknown as AiClient });
    await run(); // bị tắt trước khi ghi
    expect(store.count).toBe(0);
    await settleInsight(tx, "u1", pending, await run(), deps);
    expect(store.count).toBe(1);
  });

  it("nơi khác vừa dùng lượt cuối: bộ đếm không vượt giới hạn và không bị trả nhầm", async () => {
    store.count = 10;
    await settleInsight(tx, "u1", pending, failed(false), deps);
    await settleInsight(tx, "u1", pending, failed(true), deps);
    expect(store.count).toBe(10);
  });
});
