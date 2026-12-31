// Vòng lặp trò chuyện: gửi câu hỏi, chạy công cụ mô hình xin, gửi kết quả lại, tới khi có câu trả lời. Không biết gì về
// HTTP, kho dữ liệu hay hãng nào; nơi gọi truyền `AiClient` và các công cụ đã gắn với người dùng của phiên.
import type { AiChatErrorCode, AiEvidence } from "@kinetiq/contracts";
import {
  AiProviderError,
  type AiClient,
  type AiToolCall,
  type AiToolResult,
  type AiToolSpec,
  type AiTurnMessage,
  type AiUsageTokens,
} from "../providers/types.js";
import { ChatNumbers } from "./chat-numbers.js";
import { SentenceGuard, WITHHELD_NOTE } from "./sentence-guard.js";
import { REFERENCE_FACTS } from "./system-prompt.js";

export const CHAT_LOOP = {
  maxRounds: 6,
  maxToolCallsPerRound: 8,
  /** Gồm cả phần suy luận của mô hình, nên rộng hơn nhiều so với một câu trả lời ngắn. */
  maxOutputTokens: 4000,
  /** Ngân sách ký tự cho lịch sử hội thoại gửi kèm. */
  historyChars: 12_000,
  toolResultChars: 12_000,
} as const;

export const OUT_OF_ROUNDS_NOTE = "Mình chưa gom đủ số liệu cho câu này. Hãy hỏi hẹp hơn, ví dụ một chỉ số trong một khoảng ngày.";
export const CUT_OFF_NOTE = "Câu trả lời dài quá nên mình dừng ở đây.";
const TOO_LONG_RESULT = "Kết quả quá dài. Hãy chọn khoảng ngày ngắn hơn hoặc ít chỉ số hơn.";
const LAST_ROUND_HINT = "\n(Đã hết lượt gọi công cụ, hãy trả lời ngay.)";

export interface ChatToolOutput {
  /** JSON hoặc chữ gửi mô hình. Số trong đây được phép xuất hiện trong câu trả lời, trừ kết quả của công cụ ghi. */
  content: string;
  evidence?: AiEvidence[];
  isError?: boolean;
}

export interface ChatTool {
  spec: AiToolSpec;
  /** Dòng hiện lúc đang chạy, ví dụ `Đang xem giấc ngủ…`. */
  label: string;
  /** Công cụ ghi: kết quả chép lại chữ của chính mô hình nên không làm nguồn cho số nào. */
  writes?: boolean;
  /** Nhận đầu vào chưa kiểm; tự kiểm lược đồ. Lỗi trong dự kiến trả `isError`, không ném. */
  run(input: unknown): Promise<ChatToolOutput>;
}

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  text: string;
}

export interface RunChatInput {
  client: AiClient;
  system: string;
  /** Cũ trước; chỉ chữ, không có nội dung gốc của hãng. */
  history: readonly ChatHistoryMessage[];
  question: string;
  tools: readonly ChatTool[];
  /** Hôm nay `YYYY-MM-DD` giờ Việt Nam. */
  today: string;
  signal?: AbortSignal;
  /**
   * Chạy trước mỗi lần gọi hãng và mỗi công cụ: nơi gọi kiểm lại quyền của người dùng và huỷ `signal` khi quyền đã đổi.
   * Ném lỗi thì lượt trả lời hỏng, không gửi gì thêm.
   */
  beforeStep?: () => Promise<void>;
  onText?: (text: string) => void;
  onTool?: (label: string) => void;
}

export interface RunChatResult {
  status: "complete" | "stopped" | "failed";
  /** Chữ đã qua kiểm số, trùng với mọi mảnh đã phát. */
  text: string;
  errorCode: AiChatErrorCode | null;
  evidence: AiEvidence[];
  usage: AiUsageTokens;
  /** Hãng đã sinh chữ, hoặc bị ngắt lúc đang chạy: lượt đã tốn tiền dù có thể không có kết quả. */
  outputSpent: boolean;
  /** Số câu bị bỏ và tên công cụ đã chạy, để đếm trong log và bộ kiểm thử; không mang nội dung. */
  withheld: number;
  toolNames: string[];
  /** Lỗi ngoài dự kiến, để nơi gọi ghi tên lỗi. */
  cause?: unknown;
}

/**
 * Lịch sử gửi kèm: giữ các lượt mới nhất trong ngân sách, bắt đầu bằng câu của người dùng và luân phiên hai vai. Câu hỏi
 * chưa có câu trả lời bị bỏ.
 */
export function cutHistory(history: readonly ChatHistoryMessage[], budget: number = CHAT_LOOP.historyChars): ChatHistoryMessage[] {
  const pairs: Array<[ChatHistoryMessage, ChatHistoryMessage]> = [];
  for (let i = 0; i + 1 < history.length; i += 1) {
    const question = history[i]!;
    const answer = history[i + 1]!;
    if (question.role === "user" && answer.role === "assistant" && question.text.trim() && answer.text.trim()) pairs.push([question, answer]);
  }
  const kept: ChatHistoryMessage[] = [];
  let used = 0;
  for (const [question, answer] of pairs.reverse()) {
    used += question.text.length + answer.text.length;
    if (used > budget) break;
    kept.unshift(question, answer);
  }
  return kept;
}

const isAbort = (error: unknown, signal?: AbortSignal): boolean =>
  signal?.aborted === true || (error instanceof Error && error.name === "AbortError");

const errorResult = (call: AiToolCall, message: string): AiToolResult => ({ callId: call.id, name: call.name, content: message, isError: true });

/** Không ném: mọi kết cục nằm trong `status`, kèm phần chữ đã phát và token đã dùng để nơi gọi lưu lại. */
export async function runChat(input: RunChatInput): Promise<RunChatResult> {
  const { client, signal } = input;
  const history = cutHistory(input.history);
  const reference = new ChatNumbers();
  for (const fact of REFERENCE_FACTS) reference.addText(fact);
  const numbers = new ChatNumbers(reference).addDate(input.today).addText(input.question);
  for (const message of history) numbers.addText(message.text);

  const guard = new SentenceGuard(numbers, (text) => input.onText?.(text));
  const evidence = new Map<string, AiEvidence>();
  const usage: AiUsageTokens = { inputTokens: 0, outputTokens: 0 };
  const toolNames: string[] = [];
  let outputSpent = false;
  /** Đang chờ hãng: bị huỷ lúc này thì hãng vẫn tính tiền phần đã chạy. */
  let isWaiting = false;
  const tools = new Map(input.tools.map((tool) => [tool.spec.name, tool]));
  const specs = input.tools.map((tool) => tool.spec);
  const messages: AiTurnMessage[] = [...history, { role: "user", text: input.question }];

  const finish = (status: RunChatResult["status"], errorCode: AiChatErrorCode | null = null, cause?: unknown): RunChatResult => ({
    status,
    text: guard.text,
    errorCode,
    evidence: [...evidence.values()],
    usage,
    outputSpent,
    withheld: guard.withheld,
    toolNames,
    ...(cause === undefined ? {} : { cause }),
  });
  const done = (note?: string): RunChatResult => {
    if (guard.withheld > 0) guard.note(WITHHELD_NOTE);
    if (note) guard.note(note);
    return guard.text === "" ? finish("failed", "AI_UNAVAILABLE") : finish("complete");
  };

  const runTool = async (call: AiToolCall, index: number): Promise<AiToolResult> => {
    const tool = tools.get(call.name);
    if (!tool) return errorResult(call, "Không có công cụ này.");
    if (index >= CHAT_LOOP.maxToolCallsPerRound) return errorResult(call, "Gọi quá nhiều công cụ một lúc. Hãy trả lời với số liệu đã có.");
    input.onTool?.(tool.label);
    toolNames.push(call.name);
    const output = await tool.run(call.input);
    if (output.content.length > CHAT_LOOP.toolResultChars) return errorResult(call, TOO_LONG_RESULT);
    if (!tool.writes || output.isError) numbers.addToolContent(output.content);
    for (const item of output.evidence ?? []) evidence.set(`${item.title}|${item.href ?? ""}`, item);
    return { callId: call.id, name: call.name, content: output.content, ...(output.isError ? { isError: true } : {}) };
  };

  const step = async (): Promise<void> => {
    signal?.throwIfAborted();
    await input.beforeStep?.();
    signal?.throwIfAborted();
  };

  try {
    for (let round = 1; round <= CHAT_LOOP.maxRounds; round += 1) {
      await step();
      guard.paragraph();
      isWaiting = true;
      const turn = await client.runTurn({
        system: input.system,
        messages,
        tools: specs,
        maxOutputTokens: CHAT_LOOP.maxOutputTokens,
        effort: "medium",
        ...(signal ? { signal } : {}),
        onText: (text) => {
          outputSpent = true;
          if (!signal?.aborted) guard.push(text);
        },
      });
      usage.inputTokens += turn.usage.inputTokens;
      usage.outputTokens += turn.usage.outputTokens;
      isWaiting = false;
      outputSpent ||= turn.usage.outputTokens > 0 || turn.stop === "refusal";
      signal?.throwIfAborted();
      guard.flush({ drop: turn.stop === "max_tokens" || turn.stop === "refusal" });

      if (turn.stop === "refusal") return finish("failed", "AI_REFUSED");
      if (turn.stop === "max_tokens") return done(CUT_OFF_NOTE);
      if (turn.stop === "end" || turn.toolCalls.length === 0) return done();
      if (round === CHAT_LOOP.maxRounds) break;

      messages.push({ role: "assistant", text: turn.text, toolCalls: turn.toolCalls, raw: turn.raw });
      const results: AiToolResult[] = [];
      for (const [index, call] of turn.toolCalls.entries()) {
        await step();
        results.push(await runTool(call, index));
      }
      const last = results[results.length - 1]!;
      if (round === CHAT_LOOP.maxRounds - 1) results[results.length - 1] = { ...last, content: last.content + LAST_ROUND_HINT };
      messages.push({ role: "tool", results });
    }
    return done(OUT_OF_ROUNDS_NOTE);
  } catch (error) {
    if (isAbort(error, signal)) {
      outputSpent ||= isWaiting;
      return finish("stopped");
    }
    if (error instanceof AiProviderError) {
      outputSpent ||= error.outputSpent || error.code === "AI_REFUSED";
      usage.inputTokens += error.usage?.inputTokens ?? 0;
      usage.outputTokens += error.usage?.outputTokens ?? 0;
      return finish("failed", error.code);
    }
    return finish("failed", "AI_UNAVAILABLE", error);
  }
}
