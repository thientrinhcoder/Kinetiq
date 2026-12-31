import { randomUUID } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger, type BeforeApplicationShutdown } from "@nestjs/common";
import {
  AiCoachProfileSchema,
  DEFAULT_AI_COACH_PROFILE,
  type AiChatErrorCode,
  type AiChatRequest,
  type AiConversation,
  type AiMessage,
  type AiMessageListResponse,
  type AiQuota,
  type AgentProfile,
  type HealthCondition,
  type InjuryArea,
} from "@kinetiq/contracts";
import {
  buildChatSystemPrompt,
  createAiClient,
  detectEmergency,
  EMERGENCY_REPLIES,
  runChat,
  type AiClient,
  type AiCredentials,
  type ChatHistoryMessage,
  type ChatSafetyProfile,
  type RunChatResult,
} from "@kinetiq/agent";
import {
  addAiTokens,
  aiMemories,
  readAiKeyInfo,
  readAiSettings,
  readAiUsageCount,
  releaseAiUsage,
  setAiKeyStatus,
  takeAiUsage,
  type AiKeyStatusValue,
  type AiUsageRef,
  type UserTransaction,
} from "@kinetiq/db";
import { INJURY_AREA_NAMES } from "@kinetiq/scoring";
import { readAiAccess, readAiLimits } from "@kinetiq/worker";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { serverNow } from "../../advice/advice-window.js";
import { ApiException } from "../../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../../database/user-context.service.js";
import { AgentProfileService } from "../../me/agent-profile.service.js";
import { vietnamClock } from "../../me/journal-prompt.js";
import { AI_ENCRYPTION_KEY } from "../ai-encryption-key.js";
import { readAiQuota, toAiQuota } from "../ai-quota.js";
import {
  createConversation,
  deleteConversation,
  failStaleAnswers,
  findQuestion,
  finishAnswer,
  insertQuestion,
  listConversations,
  listMessages,
  putAnswer,
  readAnswer,
  readConversation,
  readHistory,
  savePartial,
} from "./chat-store.js";
import { CHAT_ERROR_MESSAGES, ChatRejected, REFUNDED_NOTE, type ChatStream } from "./chat-stream.js";
import { ChatToolsService } from "./chat-tools.service.js";

/** Trần cho cả một câu trả lời: mô hình treo thì người dùng không bị kẹt ở "đang trả lời". */
const ANSWER_TIMEOUT_MS = 240_000;
/** Nhịp lưu phần chữ đã kiểm; app mất luồng hỏi lại mỗi hai giây. */
const PARTIAL_SAVE_MS = 1_000;

const CONVERSATION_NOT_FOUND = "Không tìm thấy cuộc trò chuyện này.";
const MESSAGE_NOT_FOUND = "Không tìm thấy câu trả lời này.";

const CONDITION_NAMES: Record<HealthCondition, string> = {
  cardiovascular: "tim mạch",
  hypertension: "tăng huyết áp",
  diabetes: "tiểu đường",
  asthma: "hen hoặc COPD",
  other: "bệnh nền khác",
};

/** `access`: sự đồng ý, quyền đọc lịch sử hay khoá đã đổi trong lúc đang trả lời. */
type AbortCause = "user" | "timeout" | "shutdown" | "deleted" | "access";

/** Câu trả lời đang viết của một người, chỉ ở bộ nhớ tiến trình. */
interface Running {
  messageId: string | null;
  conversationId: string | null;
  controller: AbortController;
  cause: AbortCause | null;
  finished: Promise<void>;
  finish: () => void;
}

interface Prepared {
  conversationId: string;
  userMessageId: string;
  messageId: string;
  question: string;
  history: ChatHistoryMessage[];
  /** Câu trả lời đứng ngay trước câu hỏi, chỉ để máy chủ hiểu chữ "ừ"; có thể không nằm trong phần gửi hãng. */
  previousAnswer: string | null;
  credentials: AiCredentials;
  historyAllowed: boolean;
  chatLimit: number;
  usage: AiUsageRef;
  profile: AiCoachProfile;
  memories: Array<{ id: string; content: string }>;
}
type AiCoachProfile = z.infer<typeof AiCoachProfileSchema>;

type OpenStream = () => ChatStream;

/** Nơi dựng client mô hình; tách riêng để bộ kiểm thử thay bằng mô hình giả có nhãn. */
@Injectable()
export class ChatClientFactory {
  create: (credentials: AiCredentials) => AiClient = createAiClient;
}

/**
 * Trò chuyện với trợ lý. Câu trả lời chạy tách khỏi kết nối: mất luồng không dừng nó, chỉ `stop` mới dừng. Mỗi người một
 * câu đang viết. Không giao dịch nào mở trong lúc chờ mô hình. Log chỉ có mã người, mã lỗi và số đếm.
 */
@Injectable()
export class ChatService implements BeforeApplicationShutdown {
  private readonly logger = new Logger(ChatService.name);
  private readonly running = new Map<string, Running>();

  constructor(
    @Inject(UserContextService) private readonly userContext: UserContextService,
    @Inject(ChatToolsService) private readonly tools: ChatToolsService,
    @Inject(AgentProfileService) private readonly agentProfile: AgentProfileService,
    @Inject(ChatClientFactory) private readonly clients: ChatClientFactory,
    @Inject(AI_ENCRYPTION_KEY) private readonly encryptionKey: Buffer,
  ) {}

  async conversations(session: UserContextSession): Promise<AiConversation[]> {
    return this.userContext.run(session, (tx) => listConversations(tx, session.user.id));
  }

  async conversation(session: UserContextSession, id: string): Promise<AiConversation> {
    const found = isUuid(id) ? await this.userContext.run(session, (tx) => readConversation(tx, session.user.id, id)) : null;
    if (!found) throw notFound(CONVERSATION_NOT_FOUND);
    return found;
  }

  async messages(session: UserContextSession, id: string): Promise<AiMessageListResponse> {
    const userId = session.user.id;
    const result = isUuid(id)
      ? await this.userContext.run(session, async (tx) => {
          await this.failStale(tx, userId);
          const conversation = await readConversation(tx, userId, id);
          return conversation && { conversation, messages: await listMessages(tx, userId, id) };
        })
      : null;
    if (!result) throw notFound(CONVERSATION_NOT_FOUND);
    return result;
  }

  /** Tin nhắn mất theo hội thoại; ghi nhớ giữ nguyên. Câu đang viết trong đó bị dừng. */
  async remove(session: UserContextSession, id: string): Promise<void> {
    const removed = isUuid(id) && (await this.userContext.run(session, (tx) => deleteConversation(tx, session.user.id, id)));
    if (!removed) throw notFound(CONVERSATION_NOT_FOUND);
    const run = this.running.get(session.user.id);
    if (run?.conversationId === id) abort(run, "deleted");
  }

  /** Dừng theo lệnh của người dùng, xong khi phần đã viết được lưu. Câu đã kết thúc thì không làm gì. */
  async stop(session: UserContextSession, messageId: string): Promise<void> {
    const userId = session.user.id;
    const run = this.running.get(userId);
    if (run && run.messageId === messageId) {
      abort(run, "user");
      await run.finished;
      return;
    }
    const answer = isUuid(messageId)
      ? await this.userContext.run(session, async (tx) => {
          await this.failStale(tx, userId);
          return readAnswer(tx, userId, messageId);
        })
      : null;
    if (!answer) throw notFound(MESSAGE_NOT_FOUND);
  }

  /** Ném `ChatRejected` hoặc `ApiException` khi chưa mở luồng; mở rồi thì mọi kết cục là sự kiện `done` hay `error`. */
  async chat(session: UserContextSession, request: AiChatRequest, open: OpenStream): Promise<void> {
    const emergency = detectEmergency(request.text);
    if (emergency) return this.replyEmergency(session, request, EMERGENCY_REPLIES[emergency], open);

    const userId = session.user.id;
    if (this.running.has(userId)) throw new ChatRejected("AI_BUSY");
    // Giữ chỗ trước lần chờ đầu tiên để hai yêu cầu cùng lúc không cùng lọt.
    const run = startRun();
    this.running.set(userId, run);
    try {
      const prepared = await this.userContext.run(session, (tx) => this.prepare(tx, userId, request, run));
      if ("answered" in prepared) {
        const stream = open();
        stream.send({ type: "start", conversationId: prepared.conversationId, userMessageId: prepared.userMessageId, messageId: prepared.answered.id });
        stream.send({ type: "done", message: prepared.answered, quota: prepared.quota });
        stream.end();
        return;
      }
      await this.answer(session, prepared, run, open());
    } finally {
      this.running.delete(userId);
      run.finish();
    }
  }

  /**
   * Sự đồng ý, quyền đọc lịch sử hay khoá vừa đổi: ngắt ngay câu đang viết, kể cả yêu cầu đang mở tới hãng. Gọi sau khi
   * thay đổi đã ghi xong, để câu hỏi tới sau đó đọc được quyền mới.
   */
  abortRunning(userId: string): void {
    const run = this.running.get(userId);
    if (run) abort(run, "access");
  }

  async beforeApplicationShutdown(): Promise<void> {
    const runs = [...this.running.values()];
    for (const run of runs) abort(run, "shutdown");
    await Promise.all(runs.map((run) => run.finished));
  }

  /** Mọi việc trước khi gọi mô hình, trong một giao dịch: bị từ chối thì không để lại câu hỏi hay lượt nào. */
  private async prepare(
    tx: UserTransaction,
    userId: string,
    request: AiChatRequest,
    run: Running,
  ): Promise<Prepared | { answered: AiMessage; conversationId: string; userMessageId: string; quota: AiQuota }> {
    await this.failStale(tx, userId);
    const now = serverNow();
    const { date: today } = vietnamClock(now);
    const asked = await findQuestion(tx, userId, request.clientMessageId);
    if (asked?.answer?.status === "complete") {
      return { answered: asked.answer, conversationId: asked.conversationId, userMessageId: asked.id, quota: await this.readQuota(tx, userId) };
    }
    if (!asked && request.conversationId !== null && !(await readConversation(tx, userId, request.conversationId))) {
      throw notFound(CONVERSATION_NOT_FOUND);
    }

    const access = await readAiAccess(tx, userId, { encryptionKey: this.encryptionKey });
    if (!access.ok) throw new ChatRejected(DENIED[access.reason]);
    const usage: AiUsageRef = { userId, day: today, kind: "chat" };
    if ((await takeAiUsage(tx, usage, access.limits.chat)) === null) throw new ChatRejected("AI_QUOTA_EXCEEDED");

    const stored = await this.storeQuestion(tx, userId, request, asked);
    const messageId = asked?.answer?.id ?? randomUUID();
    run.messageId = messageId;
    run.conversationId = stored.conversationId;
    await putAnswer(tx, {
      userId,
      conversationId: stored.conversationId,
      id: messageId,
      replace: Boolean(asked?.answer),
      createdAt: afterQuestion(stored.createdAt),
      status: "streaming",
      content: "",
      evidence: [],
      errorCode: null,
      emergency: false,
      provider: access.credentials.provider,
      model: access.credentials.model,
    });

    const settings = await readAiSettings(tx, userId);
    const earlier = await readHistory(tx, userId, stored.conversationId, stored.createdAt);
    const previous = earlier.at(-1);
    return {
      conversationId: stored.conversationId,
      userMessageId: stored.id,
      messageId,
      question: stored.text,
      history: replayable(earlier, access.historyAllowed ? null : { consentAt: settings.consentAt, today }).map(({ role, text }) => ({ role, text })),
      previousAnswer: previous?.role === "assistant" ? previous.text : null,
      credentials: access.credentials,
      historyAllowed: access.historyAllowed,
      chatLimit: access.limits.chat,
      usage,
      profile: AiCoachProfileSchema.catch(DEFAULT_AI_COACH_PROFILE).parse({ goal: settings.goal, addressForm: settings.addressForm }),
      memories: await tx
        .select({ id: aiMemories.id, content: aiMemories.content })
        .from(aiMemories)
        .where(eq(aiMemories.userId, userId))
        .orderBy(asc(aiMemories.createdAt)),
    };
  }

  /** Gửi lại cùng `clientMessageId` thì dùng câu hỏi đã lưu, không thêm câu thứ hai. */
  private async storeQuestion(
    tx: UserTransaction,
    userId: string,
    request: AiChatRequest,
    asked: { id: string; conversationId: string; text: string; createdAt: Date } | null,
  ): Promise<{ id: string; conversationId: string; text: string; createdAt: Date }> {
    if (asked) return asked;
    const conversationId = request.conversationId ?? (await createConversation(tx, userId, request.text));
    const createdAt = new Date();
    const id = await insertQuestion(tx, { userId, conversationId, clientMessageId: request.clientMessageId, text: request.text, createdAt });
    return { id, conversationId, text: request.text, createdAt };
  }

  private async answer(session: UserContextSession, prepared: Prepared, run: Running, stream: ChatStream): Promise<void> {
    const { conversationId, userMessageId, messageId } = prepared;
    const userId = session.user.id;
    stream.send({ type: "start", conversationId, userMessageId, messageId });

    const partial = new PartialSaver((content) => this.userContext.run(session, (tx) => savePartial(tx, userId, messageId, content)));
    const timer = setTimeout(() => abort(run, "timeout"), ANSWER_TIMEOUT_MS);
    let result: RunChatResult;
    try {
      const now = serverNow();
      const { date: today, time } = vietnamClock(now);
      result = await runChat({
        client: this.clients.create(prepared.credentials),
        system: buildChatSystemPrompt({
          profile: prepared.profile,
          safety: safetyOf(await this.agentProfile.get(session)),
          memories: prepared.memories,
          today,
          time,
          historyAllowed: prepared.historyAllowed,
        }),
        history: prepared.history,
        question: prepared.question,
        tools: this.tools.build({ session, today, now, historyAllowed: prepared.historyAllowed, request: { question: prepared.question, previousAnswer: prepared.previousAnswer } }),
        today,
        signal: run.controller.signal,
        beforeStep: () => this.checkAccess(session, prepared, run),
        onTool: (label) => stream.send({ type: "tool", label }),
        onText: (text) => {
          stream.send({ type: "delta", text });
          partial.add(text);
        },
      });
    } catch (cause) {
      result = { status: "failed", text: partial.text, errorCode: "AI_UNAVAILABLE", evidence: [], usage: { inputTokens: 0, outputTokens: 0 }, outputSpent: partial.text !== "", withheld: 0, toolNames: [], cause };
    } finally {
      clearTimeout(timer);
    }
    await partial.settle();

    // Hết giờ hay máy chủ tắt là lỗi. Quyền đổi giữa chừng là việc của chính người dùng: rút đồng ý hay hết khoá thì báo
    // đúng mã đó, tắt lịch sử hay thay khoá thì như một lần dừng.
    const denied = result.status === "stopped" && run.cause === "access" ? await this.deniedCode(session) : null;
    const isFailure = result.status === "stopped" && (denied !== null || run.cause === "timeout" || run.cause === "shutdown");
    const status = isFailure ? "failed" : result.status;
    const errorCode = status === "failed" ? (denied ?? result.errorCode ?? "AI_UNAVAILABLE") : null;
    // Hãng đã sinh chữ, kể cả từ chối, thì lượt đã tốn tiền của chủ khoá: không trả lại.
    const refund = status === "failed" && !result.outputSpent;
    if (result.cause !== undefined) this.logger.error(`Lượt trò chuyện lỗi (người dùng ${userId}): ${errorName(result.cause)}`);
    if (result.withheld > 0) this.logger.warn(`Bỏ ${result.withheld} câu có số không rõ nguồn (mô hình ${prepared.credentials.model})`);

    try {
      const saved = await this.settle(session, prepared, { ...result, status, errorCode }, refund);
      if (errorCode) stream.send({ type: "error", code: errorCode, message: [CHAT_ERROR_MESSAGES[errorCode], ...(refund ? [REFUNDED_NOTE] : [])].join(" ") });
      else if (saved.message) stream.send({ type: "done", message: saved.message, quota: saved.quota });
      else stream.send({ type: "error", code: "AI_UNAVAILABLE", message: CONVERSATION_NOT_FOUND });
    } catch (error) {
      // Dòng còn `streaming` được chuyển thành `failed` ở lần đọc kế tiếp.
      this.logger.error(`Không lưu được câu trả lời (người dùng ${userId}): ${errorName(error)}`);
      stream.send({ type: "error", code: "AI_UNAVAILABLE", message: CHAT_ERROR_MESSAGES.AI_UNAVAILABLE });
    } finally {
      stream.end();
    }
  }

  private readAccess(session: UserContextSession) {
    return this.userContext.run(session, (tx) => readAiAccess(tx, session.user.id, { encryptionKey: this.encryptionKey }));
  }

  /**
   * Đọc lại sự đồng ý, quyền đọc lịch sử và khoá; khác lúc bắt đầu thì dừng. `abortRunning` đã ngắt ngay khi đổi qua API
   * này; lần đọc này bắt cả thay đổi từ nơi khác.
   */
  private async checkAccess(session: UserContextSession, prepared: Prepared, run: Running): Promise<void> {
    const access = await this.readAccess(session);
    if (!access.ok || access.historyAllowed !== prepared.historyAllowed || !sameCredentials(access.credentials, prepared.credentials)) abort(run, "access");
  }

  private async deniedCode(session: UserContextSession): Promise<AiChatErrorCode | null> {
    try {
      const access = await this.readAccess(session);
      return access.ok ? null : DENIED[access.reason];
    } catch {
      return "AI_UNAVAILABLE";
    }
  }

  /** Lưu kết cục, token, lượt và trạng thái khoá trong một giao dịch ngắn. */
  private settle(
    session: UserContextSession,
    prepared: Prepared,
    result: RunChatResult,
    refund: boolean,
  ): Promise<{ message: AiMessage | null; quota: AiQuota }> {
    const userId = session.user.id;
    return this.userContext.run(session, async (tx) => {
      const message = await finishAnswer(tx, {
        userId,
        conversationId: prepared.conversationId,
        id: prepared.messageId,
        status: result.status,
        content: result.text,
        evidence: result.evidence,
        errorCode: result.errorCode,
      });
      await addAiTokens(tx, prepared.usage, result.usage);
      if (refund) await releaseAiUsage(tx, prepared.usage);
      await this.markKey(tx, userId, prepared.credentials, result);
      return { message, quota: toAiQuota(await readAiUsageCount(tx, prepared.usage), prepared.chatLimit, prepared.usage.day) };
    });
  }

  /** Chỉ ghi khi khoá trong kho vẫn là khoá vừa dùng: người dùng có thể đã thay khoá trong lúc chờ. */
  private async markKey(tx: UserTransaction, userId: string, credentials: AiCredentials, result: RunChatResult): Promise<void> {
    if (credentials.source !== "own") return;
    const status: AiKeyStatusValue | null =
      result.errorCode === "AI_KEY_INVALID" ? "invalid" : result.errorCode === "AI_KEY_NO_CREDIT" ? "no_credit" : result.status === "complete" ? "active" : null;
    if (status === null) return;
    const info = await readAiKeyInfo(tx, userId);
    if (!info || info.provider !== credentials.provider || info.last4 !== credentials.apiKey.trim().slice(-4) || info.status === status) return;
    await setAiKeyStatus(tx, userId, status);
  }

  /**
   * Câu khẩn cấp: không cần đồng ý, khoá hay lượt, không chờ câu đang viết. Không lưu được thì vẫn trả lời: người đang nguy
   * cấp phải thấy số cấp cứu.
   */
  private async replyEmergency(session: UserContextSession, request: AiChatRequest, reply: string, open: OpenStream): Promise<void> {
    const userId = session.user.id;
    let saved: { conversationId: string; userMessageId: string; message: AiMessage; quota: AiQuota };
    try {
      saved = await this.userContext.run(session, async (tx) => {
        const asked = await findQuestion(tx, userId, request.clientMessageId);
        const known = request.conversationId !== null && (await readConversation(tx, userId, request.conversationId)) !== null;
        const question = await this.storeQuestion(tx, userId, known ? request : { ...request, conversationId: null }, asked);
        const messageId = asked?.answer?.id ?? randomUUID();
        await putAnswer(tx, {
          userId,
          conversationId: question.conversationId,
          id: messageId,
          replace: Boolean(asked?.answer),
          createdAt: afterQuestion(question.createdAt),
          status: "complete",
          content: reply,
          evidence: [],
          errorCode: null,
          emergency: true,
          provider: null,
          model: null,
        });
        const message = await readAnswer(tx, userId, messageId);
        if (!message) throw new Error("câu trả lời khẩn cấp không đọc lại được");
        return { conversationId: question.conversationId, userMessageId: question.id, message, quota: await this.readQuota(tx, userId) };
      });
    } catch (error) {
      this.logger.error(`Không lưu được câu trả lời khẩn cấp (người dùng ${userId}): ${errorName(error)}`);
      const message: AiMessage = { id: randomUUID(), role: "assistant", status: "complete", content: reply, evidence: [], errorCode: null, emergency: true, createdAt: new Date().toISOString() };
      saved = { conversationId: request.conversationId ?? randomUUID(), userMessageId: randomUUID(), message, quota: toAiQuota(0, readAiLimits("default").chat, vietnamClock(serverNow()).date) };
    }
    const stream = open();
    stream.send({ type: "start", conversationId: saved.conversationId, userMessageId: saved.userMessageId, messageId: saved.message.id });
    stream.send({ type: "delta", text: reply });
    stream.send({ type: "done", message: saved.message, quota: saved.quota });
    stream.end();
  }

  private failStale(tx: UserTransaction, userId: string): Promise<void> {
    return failStaleAnswers(tx, userId, this.running.get(userId)?.messageId ?? null);
  }

  /** Lượt còn lại khi không đi qua `readAiAccess`: giới hạn theo việc có khoá riêng hay không. */
  private async readQuota(tx: UserTransaction, userId: string): Promise<AiQuota> {
    return readAiQuota(tx, { userId, kind: "chat", source: (await readAiKeyInfo(tx, userId)) ? "own" : "default" });
  }
}

const DENIED = { consent_required: "AI_CONSENT_REQUIRED", not_configured: "AI_NOT_CONFIGURED", key_invalid: "AI_KEY_INVALID" } as const satisfies Record<string, AiChatErrorCode>;

const isUuid = (id: string): boolean => z.uuid().safeParse(id).success;
const notFound = (message: string) => new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
const sameCredentials = (a: AiCredentials, b: AiCredentials): boolean =>
  a.provider === b.provider && a.model === b.model && a.apiKey === b.apiKey && a.source === b.source;

/**
 * Các lượt cũ được gửi lại cho hãng. Chưa cho đọc lịch sử thì chỉ còn lượt của hôm nay viết sau lần đổi sự đồng ý gần nhất:
 * mỗi lần bật tắt đều ghi lại `consentAt`, nên sau mốc đó mọi câu trả lời đều được viết khi quyền lịch sử đang tắt.
 */
export function replayable<T extends { createdAt: Date }>(messages: readonly T[], off: { consentAt: Date | null; today: string } | null): T[] {
  if (off === null) return [...messages];
  const { consentAt, today } = off;
  return messages.filter(({ createdAt }) => consentAt !== null && createdAt > consentAt && vietnamClock(createdAt).date === today);
}

/** Chỉ tên lớp lỗi: thông điệp có thể chứa câu SQL kèm nội dung trò chuyện. */
const errorName = (error: unknown): string => (error instanceof Error ? error.name : typeof error);
const afterQuestion = (createdAt: Date): Date => new Date(createdAt.getTime() + 1);

function startRun(): Running {
  let finish = () => {};
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { messageId: null, conversationId: null, controller: new AbortController(), cause: null, finished, finish };
}

function abort(run: Running, cause: AbortCause): void {
  run.cause ??= cause;
  run.controller.abort();
}

export function safetyOf(profile: AgentProfile): ChatSafetyProfile {
  return {
    hrMedication: profile.hrMedication !== "none",
    pregnant: profile.pregnant,
    conditions: profile.conditions.map((condition) => CONDITION_NAMES[condition]),
    injuries: profile.injuries.map((injury) => INJURY_AREA_NAMES[injury.area as InjuryArea].toLocaleLowerCase("vi")),
  };
}

/** Lưu dần phần chữ, mỗi lúc một giao dịch, thưa nhất mỗi giây một lần. Lỗi thì bỏ qua: lần lưu cuối mới quyết định. */
class PartialSaver {
  text = "";
  private saved = "";
  private savedAt = 0;
  private pending: Promise<void> | null = null;

  constructor(private readonly save: (content: string) => Promise<void>) {}

  add(text: string): void {
    this.text += text;
    if (this.pending || Date.now() - this.savedAt < PARTIAL_SAVE_MS || this.text === this.saved) return;
    const content = this.text;
    this.savedAt = Date.now();
    this.pending = this.save(content)
      .then(() => {
        this.saved = content;
      })
      .catch(() => {})
      .finally(() => {
        this.pending = null;
      });
  }

  async settle(): Promise<void> {
    await this.pending;
  }
}
