import { describe, expect, it, vi } from "vitest";
import { AiProviderError, type AiClient, type AiToolCall, type AiTurnRequest, type AiTurnResult } from "../providers/types.js";
import { runChat, type ChatTool, type RunChatInput } from "./run-chat.js";
import { WITHHELD_NOTE } from "./sentence-guard.js";

type Turn = Partial<Pick<AiTurnResult, "text" | "toolCalls" | "stop">> & { outputTokens?: number; error?: Error };

/** Mô hình giả: mỗi lượt gọi trả một phần tử của kịch bản. */
function fakeModel(turns: Turn[]) {
  const runTurn = vi.fn((input: AiTurnRequest): Promise<AiTurnResult> => {
    const turn = turns.shift() ?? {};
    if (turn.text) input.onText?.(turn.text);
    if (turn.error) return Promise.reject(turn.error);
    const toolCalls = turn.toolCalls ?? [];
    return Promise.resolve({
      text: turn.text ?? "",
      toolCalls,
      stop: turn.stop ?? (toolCalls.length ? "tool_use" : "end"),
      usage: { inputTokens: 10, outputTokens: turn.outputTokens ?? 5 },
      raw: null,
    } as AiTurnResult);
  });
  return { client: { runTurn } as unknown as AiClient, runTurn };
}

const call = (name: string, input: unknown = {}): AiToolCall => ({ id: name, name, input }) as AiToolCall;
const tool = (name: string, content: unknown, writes = false): ChatTool & { run: ReturnType<typeof vi.fn> } => ({
  spec: { name, description: "", inputSchema: {} },
  label: name,
  writes,
  run: vi.fn(() => Promise.resolve({ content: JSON.stringify(content) })),
});
const chat = (input: Partial<RunChatInput> & Pick<RunChatInput, "client">) =>
  runChat({ system: "", history: [], question: "Mình thế nào?", tools: [], today: "2026-12-15", ...input });

describe("runChat: số trong kết quả công cụ", () => {
  it("số từ công cụ đọc được hiện", async () => {
    const { client } = fakeModel([{ toolCalls: [call("read")] }, { text: "Nhịp tim nghỉ của bạn là 58 nhịp/phút." }]);
    const result = await chat({ client, tools: [tool("read", { ten: "Nhịp tim nghỉ", gia_tri: "58 nhịp/phút" })] });
    expect(result).toMatchObject({ status: "complete", text: "Nhịp tim nghỉ của bạn là 58 nhịp/phút.", withheld: 0 });
  });

  it("số mô hình tự viết vào công cụ ghi không thành số được phép", async () => {
    const { client } = fakeModel([{ toolCalls: [call("save")] }, { text: "HRV đêm qua của bạn là 77 ms." }]);
    const result = await chat({ client, tools: [tool("save", { da_nho: "HRV đêm qua là 77 ms" }, true)] });
    expect(result).toMatchObject({ text: WITHHELD_NOTE, withheld: 1 });
  });
});

describe("runChat: kiểm quyền trước mỗi bước", () => {
  it("quyền đổi trước công cụ: không đọc dữ liệu, không gọi hãng lần nữa", async () => {
    const controller = new AbortController();
    const { client, runTurn } = fakeModel([{ toolCalls: [call("read")] }, { text: "Không được tới đây." }]);
    const read = tool("read", {});
    let steps = 0;
    const result = await chat({ client, tools: [read], signal: controller.signal, beforeStep: () => Promise.resolve(void (++steps === 2 && controller.abort())) });
    expect(result.status).toBe("stopped");
    expect(read.run).not.toHaveBeenCalled();
    expect(runTurn).toHaveBeenCalledTimes(1);
  });

  it("quyền đổi sau công cụ: kết quả công cụ không tới hãng", async () => {
    const controller = new AbortController();
    const { client, runTurn } = fakeModel([{ toolCalls: [call("read")] }, { text: "Không được tới đây." }]);
    let steps = 0;
    await chat({ client, tools: [tool("read", {})], signal: controller.signal, beforeStep: () => Promise.resolve(void (++steps === 3 && controller.abort())) });
    expect(runTurn).toHaveBeenCalledTimes(1);
  });

  it("không kiểm được quyền thì hỏng, không gửi gì", async () => {
    const { client, runTurn } = fakeModel([{ text: "Xin chào." }]);
    const result = await chat({ client, beforeStep: () => Promise.reject(new Error("db")) });
    expect(result).toMatchObject({ status: "failed", errorCode: "AI_UNAVAILABLE", outputSpent: false });
    expect(runTurn).not.toHaveBeenCalled();
  });
});

describe("runChat: hãng đã trả gì chưa", () => {
  it("từ chối sau khi viết: có đầu ra", async () => {
    const { client } = fakeModel([{ stop: "refusal", outputTokens: 12 }]);
    expect(await chat({ client })).toMatchObject({ status: "failed", errorCode: "AI_REFUSED", outputSpent: true });
  });
  it("lỗi ngay từ đầu: chưa có đầu ra", async () => {
    const { client } = fakeModel([{ error: new AiProviderError("AI_RATE_LIMITED") }]);
    expect(await chat({ client })).toMatchObject({ status: "failed", errorCode: "AI_RATE_LIMITED", outputSpent: false });
  });
  it("hãng quá hạn lúc đang chạy: đã tốn tiền", async () => {
    const { client } = fakeModel([{ error: new AiProviderError("AI_UNAVAILABLE", undefined, undefined, true) }]);
    expect(await chat({ client })).toMatchObject({ status: "failed", outputSpent: true });
  });
  it("lỗi sau khi đã có chữ: có đầu ra dù hãng chưa báo token", async () => {
    const { client } = fakeModel([{ text: "Chào bạn. ", error: new AiProviderError("AI_UNAVAILABLE") }]);
    expect(await chat({ client })).toMatchObject({ status: "failed", outputSpent: true, usage: { outputTokens: 0 } });
  });
});
