import type { AiChatEvent, AiEvidence, AiMessage, AiMessageStatus, AiQuota, AiSettings } from "@kinetiq/contracts";
import { isApiClientError } from "@/lib/api";
import { ChatRejectedError, ChatStreamBrokenError } from "./chat-stream";
import type { ChatFailure } from "./copy";
import { NEW_CONVERSATION } from "./links";
import { spokenMessage } from "./message-text";
import { pollReply } from "./reply-poll";
import type { AssistantSource } from "./source";

/** Mở `/tro-ly` thì tiếp tục cuộc mới nhất nếu còn trong chừng này. */
export const RESUME_WITHIN_MS = 30 * 60_000;
/** Đã nhận lệnh dừng mà luồng chưa báo kết thúc sau chừng này thì đọc lại từ máy chủ. */
const STOP_SETTLE_MS = 3_000;
/** Câu mới có thể là câu khẩn cấp: chờ câu đang viết dừng tối đa chừng này rồi vẫn gửi. */
const RELEASE_WAIT_MS = 3_000;
/** Vùng đọc cho trình đọc màn hình được xoá sau chừng này để vuốt không gặp chữ lặp. */
const ANNOUNCEMENT_MS = 1_000;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface ChatEntry {
  /** Khoá React, không đổi khi máy chủ cấp `id`. */
  key: string;
  id: string | null;
  role: "user" | "assistant";
  content: string;
  /** Vị trí mỗi lần chữ mới nối vào, để chỉ khúc mới có chuyển động. */
  cuts: readonly number[];
  status: AiMessageStatus;
  evidence: readonly AiEvidence[];
  emergency: boolean;
  failure: ChatFailure | null;
  /** Vừa tới trong lần mở này: được đọc to và có chuyển động; tin mở lại từ lịch sử thì không. */
  fresh: boolean;
  createdAt: string;
  /** Mã chống gửi trùng của câu hỏi; `null` với câu trả lời. */
  clientMessageId: string | null;
}

export interface ActiveReply {
  /** Câu ở dòng hoạt động, ví dụ `Đang xem giấc ngủ…`. */
  label: string;
  startedAt: number;
  stopping: boolean;
}

export interface ChatState {
  view: "loading" | "error" | "ready";
  /** Cuộc trong địa chỉ không còn. */
  notFound: boolean;
  conversationId: string | null;
  entries: readonly ChatEntry[];
  /** `null` khi không có câu nào đang được trả lời. */
  active: ActiveReply | null;
  stopFailed: boolean;
  settings: AiSettings | null;
  settingsStatus: "loading" | "ready" | "error";
  quota: AiQuota | null;
  hasConversations: boolean;
  /** Chữ cho vùng `aria-live`; rỗng khi không có gì để đọc. */
  announcement: string;
}

export interface ChatControllerOptions {
  source: AssistantSource;
  /** Cuộc đang xem có mã mới: màn cập nhật địa chỉ mà không tải lại. */
  onConversation: (conversationId: string) => void;
  onUnauthorized: () => void;
  /** Câu vừa gửi không được nhận vì câu trước chưa dừng: trả chữ về ô soạn. */
  onTextBack: (text: string) => void;
}

/** Một lượt hỏi đang theo dõi, qua luồng hoặc qua hỏi lại. */
interface Run {
  abort: AbortController;
  replyKey: string;
  messageId: string | null;
  stopRequested: boolean;
  polling: boolean;
  /** Xong khi biết `messageId`, hoặc khi luồng kết thúc mà chưa có. */
  started: Promise<void>;
  markStarted: () => void;
  rejection: ChatFailure | null;
}

export const INITIAL_CHAT_STATE: ChatState = {
  view: "loading",
  notFound: false,
  conversationId: null,
  entries: [],
  active: null,
  stopFailed: false,
  settings: null,
  settingsStatus: "loading",
  quota: null,
  hasConversations: false,
  announcement: "",
};

function toEntry(message: AiMessage, fresh: boolean): ChatEntry {
  return {
    key: message.id,
    id: message.id,
    role: message.role,
    content: message.content,
    cuts: [],
    status: message.status,
    evidence: message.evidence,
    emergency: message.emergency,
    failure: message.status === "failed" ? (message.errorCode ?? "AI_UNAVAILABLE") : null,
    fresh,
    createdAt: message.createdAt,
    clientMessageId: message.clientMessageId ?? null,
  };
}

/** Trạng thái của màn trò chuyện, tách khỏi React để luồng, hỏi lại và dừng dùng chung một chỗ. */
export class ChatController {
  #state = INITIAL_CHAT_STATE;
  readonly #listeners = new Set<() => void>();
  readonly #options: ChatControllerOptions;
  #run: Run | null = null;
  /** Theo dõi các câu trả lời đã nhường chỗ cho câu mới; hết hiệu lực khi rời cuộc. */
  #followers = new Map<string, AbortController>();
  /** Đang tải một cuộc. */
  #opening: AbortController | null = null;
  /** `?cuoc=` đã xử lý; `undefined` là chưa mở gì. */
  #opened: string | null | undefined;
  #announceTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: ChatControllerOptions) {
    this.#options = options;
  }

  readonly getState = (): ChatState => this.#state;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Rời màn: đóng luồng và thôi hỏi lại. Máy chủ vẫn viết tiếp, lần mở sau sẽ theo dõi lại. */
  dispose(): void {
    this.#leaveConversation();
    clearTimeout(this.#announceTimer);
    this.#opened = undefined;
    this.#state = { ...INITIAL_CHAT_STATE, settings: this.#state.settings, settingsStatus: this.#state.settingsStatus, quota: this.#state.quota };
  }

  async loadSettings(): Promise<void> {
    try {
      const settings = await this.#options.source.getSettings();
      this.#set({ settings, settingsStatus: "ready", quota: settings.chatQuota });
    } catch (error) {
      this.#checkSession(error);
      if (!this.#state.settings) this.#set({ settingsStatus: "error" });
    }
  }

  /** Mở theo `?cuoc=`. Địa chỉ do chính màn này vừa đổi thì không tải lại. */
  async open(requested: string | null): Promise<void> {
    if (requested === this.#opened) return;
    // Chạm lại tab Trợ lý khi đang ở một cuộc còn mới: ở nguyên đó.
    if (requested === null && this.#state.conversationId && this.#isRecent(this.#state.entries.at(-1)?.createdAt)) {
      this.#rename(this.#state.conversationId);
      return;
    }
    this.#opened = requested;
    this.#leaveConversation();
    if (requested === NEW_CONVERSATION) {
      this.#showEmpty(false);
      void this.#checkConversations();
      return;
    }
    if (requested !== null && !UUID.test(requested)) {
      this.#showEmpty(true);
      void this.#checkConversations();
      return;
    }

    const opening = new AbortController();
    this.#opening = opening;
    this.#set({ view: "loading", notFound: false, conversationId: null, entries: [], stopFailed: false });
    try {
      let conversationId = requested;
      if (conversationId === null) {
        const conversations = await this.#options.source.getConversations();
        if (opening.signal.aborted) return;
        const latest = conversations[0];
        this.#set({ hasConversations: conversations.length > 0 });
        if (!latest || !this.#isRecent(latest.updatedAt)) {
          this.#showEmpty(false);
          return;
        }
        conversationId = latest.id;
      }
      const { conversation, messages } = await this.#options.source.getMessages(conversationId, { signal: opening.signal });
      if (opening.signal.aborted) return;
      this.#set({
        view: "ready",
        conversationId: conversation.id,
        entries: messages.map((message) => toEntry(message, false)),
        hasConversations: true,
      });
      if (requested === null) this.#rename(conversation.id);
      const last = messages.at(-1);
      for (const message of messages) {
        if (message.role !== "assistant" || message.status !== "streaming") continue;
        if (message === last) this.#resume(message.id, message.id);
        else void this.#follow(message.id, message.id);
      }
    } catch (error) {
      if (opening.signal.aborted) return;
      this.#checkSession(error);
      if (isApiClientError(error) && (error.status === 404 || error.status === 400)) {
        this.#showEmpty(true);
        void this.#checkConversations();
      } else {
        this.#set({ view: "error" });
      }
    } finally {
      if (this.#opening === opening) this.#opening = null;
    }
  }

  reopen(): Promise<void> {
    const requested = this.#opened ?? null;
    this.#opened = undefined;
    return this.open(requested);
  }

  /** Mở cuộc trống ngay, không đợi địa chỉ đổi. */
  startNew(): void {
    this.#opened = NEW_CONVERSATION;
    this.#leaveConversation();
    this.#showEmpty(false);
  }

  /**
   * Gửi một câu mới; đang trả lời câu khác thì dừng câu đó trước. Trả `false` khi chưa gửi được (đang tải, câu trống).
   */
  send(raw: string): boolean {
    const text = raw.trim();
    if (text === "" || this.#state.view === "loading") return false;
    // Cuộc cũ không tải được: câu hỏi vẫn đi, ở một cuộc mới.
    if (this.#state.view === "error") this.#set({ view: "ready", conversationId: null, entries: [] });
    const clientMessageId = crypto.randomUUID();
    const question: ChatEntry = {
      key: clientMessageId,
      id: null,
      role: "user",
      content: text,
      cuts: [],
      status: "complete",
      evidence: [],
      emergency: false,
      failure: null,
      fresh: true,
      createdAt: new Date().toISOString(),
      clientMessageId,
    };
    this.#ask(question, [...this.#state.entries.map((entry) => ({ ...entry, fresh: false })), question]);
    return true;
  }

  /** `Gửi lại` và `Hỏi lại`: câu hỏng gửi cùng mã và thay tại chỗ; câu đã dừng hay đã mất mã thì hỏi như câu mới. */
  resend(): boolean {
    if (this.#run) return false;
    const { entries } = this.#state;
    const reply = entries.at(-1);
    const question = this.lastQuestion();
    if (!reply || reply.role !== "assistant" || !question) return false;
    if (reply.failure === null || question.clientMessageId === null) return this.send(question.content);
    this.#ask(question, entries.slice(0, -1));
    return true;
  }

  lastQuestion(): ChatEntry | undefined {
    return this.#state.entries.findLast((entry) => entry.role === "user");
  }

  /** Yêu cầu máy chủ dừng. Chưa có `start` thì chưa biết dừng tin nào: ghi nhớ rồi gửi ngay khi biết. */
  async stop(): Promise<void> {
    const run = this.#run;
    if (!run || this.#state.active?.stopping) return;
    run.stopRequested = true;
    this.#updateActive({ stopping: true });
    this.#set({ stopFailed: false });
    if (run.messageId) await this.#sendStop(run, run.messageId);
  }

  // ---------- Một lượt hỏi ----------

  #ask(question: ChatEntry, history: readonly ChatEntry[]): void {
    if (question.clientMessageId === null) return;
    const previous = this.#run;
    const reply: ChatEntry = {
      key: crypto.randomUUID(),
      id: null,
      role: "assistant",
      content: "",
      cuts: [],
      status: "streaming",
      evidence: [],
      emergency: false,
      failure: null,
      fresh: true,
      createdAt: new Date().toISOString(),
      clientMessageId: null,
    };
    const run = this.#track(reply.key, null);
    this.#set({
      entries: [...history, reply],
      notFound: false,
      stopFailed: false,
      active: { label: previous ? "Đang dừng câu trước…" : "Đang đọc câu hỏi…", startedAt: Date.now(), stopping: false },
    });
    this.#announce("Trợ lý đang trả lời.");
    void this.#stream(run, question, previous);
  }

  async #stream(run: Run, question: ChatEntry, previous: Run | null): Promise<void> {
    let released = true;
    if (previous) {
      released = await this.#release(previous);
      if (this.#run !== run) return run.markStarted();
      this.#updateActive({ label: "Đang đọc câu hỏi…" });
    }
    try {
      await this.#options.source.streamChat(
        {
          // Đọc sau khi câu trước nhường chỗ: chính câu đó có thể vừa tạo ra cuộc này.
          conversationId: this.#state.conversationId,
          clientMessageId: question.clientMessageId ?? question.key,
          text: question.content,
        },
        { signal: run.abort.signal, onEvent: (event) => this.#onEvent(run, question.key, event) },
      );
    } catch (error) {
      if (error instanceof ChatRejectedError) run.rejection = error.code;
      if (this.#run !== run || run.polling) return;
      if (run.rejection === "AI_BUSY" && !released && previous && this.#takeBack(run, question, previous)) return;
      this.#onStreamError(run, error);
    } finally {
      run.markStarted();
    }
  }

  /**
   * Dừng câu đang viết để nhường chỗ cho câu mới; trả `false` khi không chắc máy chủ đã dừng. Luôn kết thúc trong
   * `RELEASE_WAIT_MS`. Kết cục thật của câu cũ được đọc lại từ máy chủ.
   */
  async #release(previous: Run): Promise<boolean> {
    // Rời cuộc trong lúc chờ thì câu cũ không được đổi địa chỉ hay trạng thái của cuộc mới.
    this.#followers.set(previous.replyKey, previous.abort);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), RELEASE_WAIT_MS);
    });
    const stop = async (): Promise<boolean> => {
      await previous.started;
      if (previous.messageId === null) return true;
      try {
        await this.#options.source.stopReply(previous.messageId);
        return true;
      } catch (error) {
        return isApiClientError(error) && error.status === 404;
      }
    };
    const released = await Promise.race([stop(), deadline]);
    clearTimeout(timer);
    if (previous.abort.signal.aborted) return released;
    previous.abort.abort();
    if (previous.messageId) void this.#follow(previous.replyKey, previous.messageId);
    else this.#patch(previous.replyKey, { status: "failed", failure: previous.rejection ?? "NOT_SENT" });
    return released;
  }

  /** Câu trước vẫn chạy nên máy chủ không nhận câu mới: gỡ câu mới, trả chữ về ô soạn, theo dõi tiếp câu trước. */
  #takeBack(run: Run, question: ChatEntry, previous: Run): boolean {
    const entry = this.#state.entries.find((item) => item.key === previous.replyKey);
    if (!previous.messageId || entry?.status !== "streaming") return false;
    this.#set({ entries: this.#state.entries.filter((item) => item.key !== question.key && item.key !== run.replyKey) });
    this.#followers.get(previous.replyKey)?.abort();
    this.#resume(previous.replyKey, previous.messageId);
    this.#set({ stopFailed: true });
    this.#options.onTextBack(question.content);
    return true;
  }

  /** Đọc lại một câu không còn ở dòng hoạt động tới khi máy chủ cho biết kết cục. */
  async #follow(replyKey: string, messageId: string): Promise<void> {
    const { conversationId } = this.#state;
    if (conversationId === null) return;
    const abort = new AbortController();
    this.#followers.set(replyKey, abort);
    try {
      const outcome = await pollReply({
        signal: abort.signal,
        load: () => this.#loadReply(conversationId, messageId, abort.signal),
        onMessage: (message) => {
          if (message.status !== "streaming") this.#patch(replyKey, { ...toEntry(message, false), key: replyKey });
        },
        onError: (error) => error instanceof MissingReplyError || (isApiClientError(error) && error.kind !== "network"),
      });
      if (outcome !== "settled") this.#patch(replyKey, { status: "failed", failure: "AI_UNAVAILABLE" });
    } catch (error) {
      if (!abort.signal.aborted) throw error;
    }
  }

  async #loadReply(conversationId: string, messageId: string, signal: AbortSignal): Promise<AiMessage> {
    const { messages } = await this.#options.source.getMessages(conversationId, { signal });
    const message = messages.find((candidate) => candidate.id === messageId);
    if (!message) throw new MissingReplyError();
    return message;
  }

  #track(replyKey: string, messageId: string | null): Run {
    let markStarted = () => {};
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    if (messageId !== null) markStarted();
    const run: Run = {
      abort: new AbortController(),
      replyKey,
      messageId,
      stopRequested: false,
      polling: false,
      started,
      markStarted,
      rejection: null,
    };
    this.#run = run;
    return run;
  }

  #onEvent(run: Run, questionKey: string, event: AiChatEvent): void {
    if (run.abort.signal.aborted || run.polling) return;
    // Câu đã nhường chỗ chỉ còn cần mã để dừng; kết cục của nó đọc lại sau.
    if (this.#run !== run && event.type !== "start") return;
    switch (event.type) {
      case "start":
        run.messageId = event.messageId;
        run.markStarted();
        this.#patch(questionKey, { id: event.userMessageId });
        this.#patch(run.replyKey, { id: event.messageId });
        if (this.#state.conversationId !== event.conversationId) {
          this.#set({ conversationId: event.conversationId, hasConversations: true });
          this.#rename(event.conversationId);
        }
        if (run.stopRequested && this.#run === run) void this.#sendStop(run, event.messageId);
        return;
      case "tool":
        this.#updateActive({ label: event.label });
        return;
      case "delta": {
        const reply = this.#reply(run);
        if (!reply || event.text === "") return;
        this.#patch(run.replyKey, {
          content: reply.content + event.text,
          cuts: [...reply.cuts, reply.content.length],
        });
        this.#updateActive({ label: "Đang viết tiếp…" });
        return;
      }
      case "done":
        this.#settle(run, event.message);
        this.#set({ quota: event.quota });
        return;
      case "error":
        this.#fail(run, event.code);
        return;
    }
  }

  #onStreamError(run: Run, error: unknown): void {
    if (error instanceof ChatRejectedError) {
      this.#fail(run, error.code);
    } else if (error instanceof ChatStreamBrokenError || (isApiClientError(error) && error.kind === "network")) {
      // Chưa có `start` thì câu hỏi có thể chưa tới; gửi lại cùng mã không tạo câu thứ hai.
      if (run.messageId) void this.#poll(run, run.messageId);
      else this.#fail(run, "NOT_SENT");
    } else if (isApiClientError(error) && error.kind === "unauthorized") {
      this.#fail(run, "NOT_SENT");
      this.#options.onUnauthorized();
    } else if (isApiClientError(error) && error.status === 404) {
      // Cuộc này vừa bị xoá ở máy khác: lần gửi lại mở cuộc mới thay vì hỏng mãi.
      this.#set({ conversationId: null, notFound: true });
      this.#fail(run, "NOT_SENT");
    } else {
      this.#fail(run, "AI_UNAVAILABLE");
    }
  }

  /** Mở lại cuộc có câu trả lời đang viết dở. */
  #resume(replyKey: string, messageId: string): void {
    void this.#poll(this.#track(replyKey, messageId), messageId);
  }

  async #poll(run: Run, messageId: string): Promise<void> {
    const { conversationId } = this.#state;
    if (run.polling || conversationId === null) return;
    // Từ đây chỉ tin máy chủ: đóng luồng cũ để không trộn hai nguồn chữ.
    run.abort.abort();
    run.abort = new AbortController();
    run.polling = true;
    this.#set({
      active: {
        label: "Trợ lý vẫn đang viết…",
        startedAt: this.#state.active?.startedAt ?? Date.now(),
        stopping: run.stopRequested,
      },
    });
    const { signal } = run.abort;
    let failed: "session" | "gone" | null = null;
    try {
      const outcome = await pollReply({
        signal,
        load: () => this.#loadReply(conversationId, messageId, signal),
        onMessage: (message) => {
          if (this.#run !== run) return;
          if (message.status !== "streaming") {
            this.#settle(run, message);
            void this.loadSettings();
          } else if (message.content.length > (this.#reply(run)?.content.length ?? 0)) {
            this.#patch(run.replyKey, { content: message.content, cuts: [] });
          }
        },
        onError: (error) => {
          if (isApiClientError(error) && error.kind === "unauthorized") failed = "session";
          else if (error instanceof MissingReplyError || (isApiClientError(error) && error.status === 404)) failed = "gone";
          return failed !== null;
        },
      });
      if (this.#run !== run || outcome === "settled") return;
      if (failed === "gone") this.#set({ conversationId: null, notFound: true });
      this.#fail(run, "AI_UNAVAILABLE");
      if (failed === "session") this.#options.onUnauthorized();
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  async #sendStop(run: Run, messageId: string): Promise<void> {
    try {
      await this.#options.source.stopReply(messageId);
    } catch (error) {
      if (this.#run !== run) return;
      // Câu trả lời vừa xong trước lệnh dừng: luồng hoặc lần hỏi lại sẽ giao kết quả thật.
      if (!(isApiClientError(error) && (error.status === 404 || error.status === 409))) {
        this.#checkSession(error);
        run.stopRequested = false;
        this.#updateActive({ stopping: false });
        this.#set({ stopFailed: true });
        return;
      }
    }
    if (this.#run !== run || run.polling) return;
    setTimeout(() => {
      if (this.#run === run) void this.#poll(run, messageId);
    }, STOP_SETTLE_MS);
  }

  /** Bản cuối của máy chủ thay toàn bộ chữ đã nối. */
  #settle(run: Run, message: AiMessage): void {
    const entry = toEntry(message, true);
    this.#patch(run.replyKey, { ...entry, key: run.replyKey });
    this.#finish();
    if (entry.failure) void this.loadSettings();
    else if (message.status === "stopped") this.#announce("Đã dừng câu trả lời.");
    else if (!message.emergency) this.#announce(spokenMessage(message.content, message.evidence.length));
  }

  #fail(run: Run, failure: ChatFailure): void {
    this.#patch(run.replyKey, { status: "failed", failure });
    this.#finish();
    // Câu lỗi cần số lượt và trạng thái khoá mới nhất.
    if (failure !== "NOT_SENT") void this.loadSettings();
  }

  #finish(): void {
    this.#run = null;
    this.#set({ active: null, stopFailed: false });
  }

  // ---------- Trạng thái ----------

  #leaveConversation(): void {
    this.#opening?.abort();
    this.#opening = null;
    this.#run?.abort.abort();
    this.#run = null;
    for (const follower of this.#followers.values()) follower.abort();
    this.#followers.clear();
    if (this.#state.active) this.#set({ active: null });
  }

  #showEmpty(notFound: boolean): void {
    this.#set({ view: "ready", notFound, conversationId: null, entries: [], stopFailed: false });
  }

  /** Chỉ để biết có nên hiện lối vào các cuộc trước; hỏng thì thôi. */
  async #checkConversations(): Promise<void> {
    try {
      const conversations = await this.#options.source.getConversations();
      this.#set({ hasConversations: conversations.length > 0 });
    } catch (error) {
      this.#checkSession(error);
    }
  }

  #rename(conversationId: string): void {
    this.#opened = conversationId;
    this.#options.onConversation(conversationId);
  }

  #isRecent(at: string | undefined): boolean {
    return at !== undefined && Date.now() - Date.parse(at) <= RESUME_WITHIN_MS;
  }

  #checkSession(error: unknown): void {
    if (isApiClientError(error) && error.kind === "unauthorized") this.#options.onUnauthorized();
  }

  #reply(run: Run): ChatEntry | undefined {
    return this.#state.entries.find((entry) => entry.key === run.replyKey);
  }

  #patch(key: string, change: Partial<ChatEntry>): void {
    this.#set({ entries: this.#state.entries.map((entry) => (entry.key === key ? { ...entry, ...change } : entry)) });
  }

  #updateActive(change: Partial<ActiveReply>): void {
    if (this.#state.active) this.#set({ active: { ...this.#state.active, ...change } });
  }

  #announce(announcement: string): void {
    clearTimeout(this.#announceTimer);
    this.#set({ announcement });
    this.#announceTimer = setTimeout(() => this.#set({ announcement: "" }), ANNOUNCEMENT_MS);
  }

  #set(change: Partial<ChatState>): void {
    this.#state = { ...this.#state, ...change };
    for (const listener of this.#listeners) listener();
  }
}

class MissingReplyError extends Error {
  override readonly name = "MissingReplyError";
}
