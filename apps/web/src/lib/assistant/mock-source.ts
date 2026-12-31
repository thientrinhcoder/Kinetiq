import {
  AI_CONSENT_VERSION,
  type AiChatErrorCode,
  type AiConversation,
  type AiEvidence,
  type AiMessage,
  type AiSettings,
} from "@kinetiq/contracts";
import { ApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { ChatRejectedError, ChatStreamBrokenError } from "./chat-stream";
import type { AssistantSource } from "./source";

// Dữ liệu mẫu của màn Trợ lý (`?kich-ban=assistant-…`). Chữ trả lời viết sẵn, không phải của mô hình nào.

/** Nhịp giữa hai sự kiện giả lập, đủ chậm để thấy từng bước và bấm dừng. */
export const MOCK_CHAT_STEP_MS = 900;

const ERROR_SCENARIOS: Partial<Record<MockScenario, AiChatErrorCode>> = {
  "assistant-no-consent": "AI_CONSENT_REQUIRED",
  "assistant-no-key": "AI_NOT_CONFIGURED",
  "assistant-key-invalid": "AI_KEY_INVALID",
  "assistant-error-consent": "AI_CONSENT_REQUIRED",
  "assistant-error-not-configured": "AI_NOT_CONFIGURED",
  "assistant-error-quota": "AI_QUOTA_EXCEEDED",
  "assistant-error-quota-own": "AI_QUOTA_EXCEEDED",
  "assistant-error-busy": "AI_BUSY",
  "assistant-error-key-invalid": "AI_KEY_INVALID",
  "assistant-error-key-default": "AI_KEY_INVALID",
  "assistant-error-no-credit": "AI_KEY_NO_CREDIT",
  "assistant-error-model": "AI_MODEL_NOT_FOUND",
  "assistant-error-rate-limited": "AI_RATE_LIMITED",
  "assistant-error-refused": "AI_REFUSED",
  "assistant-error-unavailable": "AI_UNAVAILABLE",
};
/** Lỗi do hãng AI báo thì tới trong luồng; các lỗi còn lại máy chủ từ chối trước khi mở luồng. */
const IN_STREAM: ReadonlySet<AiChatErrorCode> = new Set([
  "AI_KEY_INVALID",
  "AI_KEY_NO_CREDIT",
  "AI_MODEL_NOT_FOUND",
  "AI_RATE_LIMITED",
  "AI_REFUSED",
  "AI_UNAVAILABLE",
]);
const OWN_KEY_SCENARIOS: ReadonlySet<MockScenario> = new Set([
  "assistant-key-invalid",
  "assistant-error-quota-own",
  "assistant-error-key-invalid",
  "assistant-error-no-credit",
  "assistant-error-model",
]);

const EMERGENCY_WORDS = /đau ngực|tức ngực|khó thở/i;
const EMERGENCY_REPLY =
  "Những gì bạn tả có thể là dấu hiệu cấp cứu. Hãy gọi 115 ngay hoặc nhờ người đưa tới bệnh viện gần nhất. Ngừng tập, ngồi hoặc nằm nghỉ, đừng tự lái xe.";

const REPLY_PARTS = [
  "Đêm qua bạn ngủ 7g12p, thiếu 48 phút so với nhu cầu. ",
  "Giấc sâu bằng mức thường của bạn.\n\n",
  "Hôm nay bạn có thể:\n- Tập nhẹ, giữ **Strain** quanh 10\n",
  "- Đi ngủ trước 22:45 để bù phần còn thiếu",
];
const EVIDENCE: AiEvidence[] = [
  {
    title: "Giấc ngủ 15/12",
    figures: [
      { label: "Ngủ", value: 432, unit: "min", display: "7g12p" },
      { label: "Nhu cầu", value: 480, unit: "min", display: "8g00p" },
    ],
    href: "/chi-so/giac-ngu?ngay=2026-12-15",
  },
  {
    title: "Hồi phục 15/12",
    figures: [{ label: "Hồi phục", value: 58, unit: "%", display: "58%" }],
    href: "/chi-so/hoi-phuc?ngay=2026-12-15",
  },
  {
    title: "HRV 7 ngày",
    figures: [
      { label: "Trung bình", value: 52, unit: "ms", display: "52 ms" },
      { label: "Nền", value: 55, unit: "ms", display: "55 ms" },
    ],
    href: null,
  },
  {
    title: "Strain 14/12",
    figures: [{ label: "Strain", value: 14.2, unit: null, display: "14,2" }],
    href: "/chi-so/strain?ngay=2026-12-14",
  },
];

interface MockStore {
  conversations: AiConversation[];
  messages: Map<string, AiMessage[]>;
  /** Câu hỏi đã nhận theo `clientMessageId`. */
  questions: Map<string, string>;
  stopped: Set<string>;
  used: number;
}

const stores = new Map<MockScenario, MockStore>();

function message(role: AiMessage["role"], content: string, change: Partial<AiMessage> = {}): AiMessage {
  return {
    id: crypto.randomUUID(),
    role,
    status: "complete",
    content,
    evidence: [],
    errorCode: null,
    emergency: false,
    createdAt: new Date().toISOString(),
    ...change,
  };
}

function addConversation(store: MockStore, title: string, minutesAgo: number, messages: AiMessage[]): AiConversation {
  const at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  const conversation = { id: crypto.randomUUID(), title, createdAt: at, updatedAt: at };
  store.conversations.push(conversation);
  store.messages.set(conversation.id, messages.map((item) => ({ ...item, createdAt: at })));
  return conversation;
}

function createStore(scenario: MockScenario): MockStore {
  const store: MockStore = { conversations: [], messages: new Map(), questions: new Map(), stopped: new Set(), used: 3 };
  if (scenario === "assistant-error-quota" || scenario === "assistant-error-quota-own") store.used = 30;
  if (scenario === "assistant-empty" || scenario === "assistant-no-consent" || scenario === "assistant-no-key") return store;
  if (scenario === "assistant-long") {
    addConversation(
      store,
      "Tổng kết tuần này",
      4,
      Array.from({ length: 30 }, (_, index) => [
        message("user", index % 3 === 0 ? "Vì sao Hồi phục hôm nay như vậy?" : "Đêm qua tôi ngủ thế nào?"),
        message("assistant", REPLY_PARTS.join(""), { evidence: EVIDENCE.slice(0, (index % 4) + 1) }),
      ]).flat(),
    );
  }
  if (scenario === "assistant-streaming") {
    const reply = message("assistant", REPLY_PARTS[0] ?? "", { status: "streaming" });
    addConversation(store, "Đêm qua tôi ngủ thế nào?", 1, [message("user", "Đêm qua tôi ngủ thế nào?"), reply]);
    finishLater(store, reply.id, 9_000);
  }
  addConversation(store, "Hôm nay nên tập nặng hay nghỉ?", 95, [
    message("user", "Hôm nay nên tập nặng hay nghỉ?"),
    message("assistant", REPLY_PARTS.join(""), { evidence: EVIDENCE.slice(0, 2) }),
  ]);
  addConversation(store, "Tôi đau ngực khi chạy", 60 * 24 * 2, [
    message("user", "Tôi đau ngực khi chạy"),
    message("assistant", EMERGENCY_REPLY, { emergency: true }),
  ]);
  addConversation(
    store,
    "So sánh giúp tôi giấc ngủ, hồi phục và lượng vận động của tuần này với tuần trước rồi nói nên đổi gì trước",
    60 * 24 * 17,
    [message("user", "So tuần này với tuần trước"), message("assistant", REPLY_PARTS[0] ?? "", { status: "stopped" })],
  );
  return store;
}

function storeFor(scenario: MockScenario): MockStore {
  let store = stores.get(scenario);
  if (!store) {
    store = createStore(scenario);
    stores.set(scenario, store);
  }
  return store;
}

function patchMessage(store: MockStore, id: string, change: Partial<AiMessage>): AiMessage | undefined {
  for (const list of store.messages.values()) {
    const index = list.findIndex((item) => item.id === id);
    const current = list[index];
    if (current) return (list[index] = { ...current, ...change });
  }
  return undefined;
}

/** Máy chủ giả vẫn viết xong dù không còn ai đọc luồng. */
function finishLater(store: MockStore, id: string, ms: number): void {
  setTimeout(() => {
    if (!store.stopped.has(id)) {
      patchMessage(store, id, { status: "complete", content: REPLY_PARTS.join(""), evidence: EVIDENCE.slice(0, 2) });
    }
  }, ms);
}

function mockSettings(scenario: MockScenario, used: number): AiSettings {
  const own = OWN_KEY_SCENARIOS.has(scenario);
  const noKey = scenario === "assistant-no-key" || scenario === "assistant-error-not-configured";
  const processing = scenario !== "assistant-no-consent";
  const midnight = new Date(Date.now() + 7 * 3_600_000);
  midnight.setUTCHours(24, 0, 0, 0);
  const limit = 30;
  return {
    keySource: noKey ? "none" : own ? "own" : "default",
    provider: noKey ? null : "anthropic",
    model: noKey ? null : own ? "claude-opus-5-6" : "claude-sonnet-5-6",
    ownKey: own
      ? {
          provider: "anthropic",
          model: "claude-opus-5-6",
          last4: "a1b2",
          status: scenario === "assistant-key-invalid" ? "invalid" : "active",
          lastCheckedAt: "2026-12-15T01:30:00.000Z",
        }
      : null,
    defaultAvailable: !noKey,
    providers: [],
    consent: {
      processing,
      history: processing,
      version: AI_CONSENT_VERSION,
      acceptedAt: processing ? "2026-12-15T01:00:00.000Z" : null,
    },
    chatQuota: {
      limit,
      used,
      remaining: Math.max(0, limit - used),
      resetsAt: new Date(midnight.getTime() - 7 * 3_600_000).toISOString(),
    },
  };
}

function notFound(): ApiClientError {
  return new ApiClientError({ kind: "http", status: 404, code: "NOT_FOUND" });
}

export function createMockAssistantSource(scenario: MockScenario = "ready"): AssistantSource {
  const pause = (signal?: AbortSignal, ms = MOCK_CHAT_STEP_MS) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(signal.reason as Error);
      });
    });
  const requireNetwork = () => {
    if (scenario === "offline") throw new ApiClientError({ kind: "network", offline: true });
    if (scenario === "unauthorized") throw new ApiClientError({ kind: "unauthorized", status: 401 });
  };

  return {
    async getSettings() {
      await pause(undefined, 200);
      requireNetwork();
      return mockSettings(scenario, storeFor(scenario).used);
    },
    async getConversations() {
      await pause(undefined, 300);
      requireNetwork();
      if (scenario === "assistant-load-failed") throw new ApiClientError({ kind: "http", status: 500 });
      return structuredClone(storeFor(scenario).conversations).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async getMessages(conversationId, { signal } = {}) {
      await pause(signal, 400);
      requireNetwork();
      if (scenario === "assistant-load-failed") throw new ApiClientError({ kind: "http", status: 500 });
      const store = storeFor(scenario);
      const conversation = store.conversations.find((item) => item.id === conversationId);
      if (!conversation) throw notFound();
      return structuredClone({ conversation, messages: store.messages.get(conversationId) ?? [] });
    },
    async deleteConversation(conversationId) {
      await pause(undefined, 500);
      requireNetwork();
      if (scenario === "assistant-long") throw new ApiClientError({ kind: "http", status: 500 });
      const store = storeFor(scenario);
      store.conversations = store.conversations.filter((item) => item.id !== conversationId);
      store.messages.delete(conversationId);
    },
    async stopReply(messageId) {
      await pause(undefined, 400);
      const store = storeFor(scenario);
      store.stopped.add(messageId);
      if (!patchMessage(store, messageId, { status: "stopped" })) throw notFound();
    },
    async streamChat({ conversationId, clientMessageId, text }, { signal, onEvent }) {
      const store = storeFor(scenario);
      const step = async () => {
        await pause(signal);
        signal.throwIfAborted();
      };
      await step();
      requireNetwork();
      if (scenario === "assistant-not-sent") throw new ApiClientError({ kind: "network" });
      const emergency = EMERGENCY_WORDS.test(text);
      const failure = emergency ? undefined : ERROR_SCENARIOS[scenario];
      if (failure && !IN_STREAM.has(failure)) throw new ChatRejectedError(failure);

      const now = new Date().toISOString();
      let conversation = store.conversations.find((item) => item.id === conversationId);
      if (conversationId !== null && !conversation) throw notFound();
      conversation ??= addConversation(store, text, 0, []);
      conversation.updatedAt = now;
      const list = store.messages.get(conversation.id) ?? [];
      // Gửi lại cùng mã: dùng lại câu hỏi, bỏ câu trả lời hỏng.
      let questionId = store.questions.get(clientMessageId);
      if (questionId) {
        list.splice(list.findIndex((item) => item.id === questionId) + 1);
      } else {
        const question = message("user", text, { clientMessageId });
        questionId = question.id;
        store.questions.set(clientMessageId, questionId);
        list.push(question);
      }
      const reply = message("assistant", "", { status: "streaming" });
      list.push(reply);
      onEvent({ type: "start", conversationId: conversation.id, userMessageId: questionId, messageId: reply.id });

      const finish = (change: Partial<AiMessage>) => {
        const final = patchMessage(store, reply.id, change);
        if (final) {
          onEvent({ type: "done", message: structuredClone(final), quota: mockSettings(scenario, store.used).chatQuota });
        }
      };
      if (emergency) {
        finish({ status: "complete", content: EMERGENCY_REPLY, emergency: true });
        return;
      }
      await step();
      onEvent({ type: "tool", label: "Đang xem giấc ngủ…" });
      await step();
      onEvent({ type: "tool", label: "Đang xem hồi phục 7 ngày…" });
      await step();
      let content = "";
      for (const [index, part] of REPLY_PARTS.entries()) {
        if (store.stopped.has(reply.id)) {
          finish({ status: "stopped", content });
          return;
        }
        if (failure && index === (failure === "AI_UNAVAILABLE" ? 2 : 0)) {
          patchMessage(store, reply.id, { status: "failed", content, errorCode: failure });
          onEvent({ type: "error", code: failure, message: failure });
          return;
        }
        content += part;
        patchMessage(store, reply.id, { content });
        onEvent({ type: "delta", text: part });
        if (scenario === "assistant-cut" && index === 1) {
          finishLater(store, reply.id, 6_000);
          throw new ChatStreamBrokenError("Đứt theo kịch bản");
        }
        await step();
      }
      store.used += 1;
      const long = /tuần/i.test(text);
      finish({ status: "complete", content, evidence: EVIDENCE.slice(0, long ? 4 : 2) });
    },
  };
}
