import {
  ADVICE_WINDOWS,
  AI_CONSENT_VERSION,
  AI_LIMITS,
  DEFAULT_AI_COACH_PROFILE,
  type AdviceAiStatus,
  type AdviceInsight,
  type AdviceWindow,
  type AiAdviceRequest,
  type AiChatErrorCode,
  type AiCoachProfile,
  type AiMemory,
  type AiProviderOption,
  type AiSettings,
  type DayAdvice,
  type TodayResponse,
} from "@kinetiq/contracts";
import { ApiClientError } from "@/lib/api";
import { toVnDateKey } from "@/lib/format";
import type { MockScenario } from "./config";
import type { DataSource } from "./types";

/*
 * Trợ lý AI giả lập của chế độ mock: cài đặt, khoá, hồ sơ xưng hô, ghi nhớ và nhận định ở Hôm nay. Không gọi hãng nào.
 * Trạng thái giữ ở mức module theo kịch bản nên `/toi`, `/toi/tro-ly` và `/toi/tro-ly/khoa` thấy cùng một cài đặt; tải
 * lại trang thì về trạng thái đầu của kịch bản.
 */

type AiScenario = Extract<MockScenario, `ai-${string}`>;
const isAiScenario = (scenario: MockScenario): scenario is AiScenario => scenario.startsWith("ai-");

/** Thời gian giả lập một lần kiểm tra khoá và một lần viết nhận định. */
export const MOCK_AI_CHECK_MS = 1200;
export const MOCK_AI_ADVICE_MS = 2500;

/** Tiền tố khoá mẫu quyết định kết quả kiểm tra; khoá khác (đủ 16 ký tự) là dùng được. */
export const MOCK_AI_KEY_PREFIXES: readonly (readonly [prefix: string, code: AiChatErrorCode])[] = [
  ["sai", "AI_KEY_INVALID"],
  ["hettien", "AI_KEY_NO_CREDIT"],
  ["gioihan", "AI_RATE_LIMITED"],
  ["loi", "AI_UNAVAILABLE"],
];
/** Mã mô hình mẫu mà mọi khoá đều không gọi được. */
export const MOCK_AI_MISSING_MODEL = "khong-co";

const PROVIDERS: AiProviderOption[] = [
  {
    id: "anthropic",
    label: "Claude (Anthropic)",
    defaultModel: "claude-sonnet-5-6",
    models: [
      { id: "claude-sonnet-5-6", label: "Claude Sonnet 5.6, cân bằng" },
      { id: "claude-opus-5-6", label: "Claude Opus 5.6, phân tích sâu" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5, rẻ nhất" },
    ],
    keyUrl: "https://platform.claude.com/settings/keys",
  },
  {
    id: "openai",
    label: "ChatGPT (OpenAI)",
    defaultModel: "gpt-6.2-sol",
    models: [
      { id: "gpt-6.2-sol", label: "GPT-6.2 Sol, cân bằng" },
      { id: "gpt-6-luna", label: "GPT-6 Luna, rẻ nhất" },
    ],
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "google",
    label: "Gemini (Google)",
    defaultModel: "gemini-3.8-flash",
    models: [{ id: "gemini-3.8-flash", label: "Gemini 3.8 Flash, cân bằng" }],
    keyUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "openrouter",
    label: "OpenRouter (mô hình khác)",
    defaultModel: "anthropic/claude-sonnet-5.6",
    models: [{ id: "anthropic/claude-sonnet-5.6", label: "Claude Sonnet 5.6 qua OpenRouter" }],
    keyUrl: "https://openrouter.ai/keys",
  },
];

interface AiMockStore {
  defaultAvailable: boolean;
  ownKey: AiSettings["ownKey"];
  consent: AiSettings["consent"];
  used: number;
  profile: AiCoachProfile;
  memories: AiMemory[];
}

const NOT_ASKED: AiSettings["consent"] = { processing: false, history: false, version: AI_CONSENT_VERSION, acceptedAt: null };
const ACCEPTED: AiSettings["consent"] = {
  processing: true,
  history: true,
  version: AI_CONSENT_VERSION,
  acceptedAt: "2026-12-15T01:12:00.000Z",
};
const OWN_KEY: NonNullable<AiSettings["ownKey"]> = {
  provider: "anthropic",
  model: "claude-sonnet-5-6",
  last4: "a1b2",
  status: "active",
  lastCheckedAt: "2026-12-15T01:12:00.000Z",
};

const memory = (index: number, content: string, createdAt: string): AiMemory => ({
  id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
  content,
  createdAt,
});
const MEMORIES: AiMemory[] = [
  memory(2, "Tập buổi sáng", "2026-12-14T01:30:00.000Z"),
  memory(1, "Không thích chạy ngoài trời khi mưa, thay bằng đạp xe trong nhà", "2026-12-08T13:05:00.000Z"),
];

function initialStore(scenario: MockScenario): AiMockStore {
  const base: AiMockStore = {
    defaultAvailable: true,
    ownKey: null,
    consent: ACCEPTED,
    used: 3,
    profile: { goal: "Chạy 10 km vào tháng 3", addressForm: "anh" },
    memories: MEMORIES,
  };
  switch (scenario) {
    case "ai-own":
      return { ...base, ownKey: OWN_KEY };
    case "ai-own-only":
      return { ...base, ownKey: OWN_KEY, defaultAvailable: false };
    case "ai-own-invalid":
      return { ...base, ownKey: { ...OWN_KEY, status: "invalid" } };
    case "ai-own-no-credit":
      return { ...base, ownKey: { ...OWN_KEY, status: "no_credit" } };
    case "ai-no-key":
      return { ...base, defaultAvailable: false };
    case "ai-consent-changed":
      return { ...base, consent: { processing: false, history: false, version: "2026-06-01", acceptedAt: ACCEPTED.acceptedAt } };
    case "ai-no-history":
      return { ...base, consent: { ...ACCEPTED, history: false } };
    case "ai-memories-full":
      return {
        ...base,
        memories: Array.from({ length: AI_LIMITS.memoriesMax }, (_, i) =>
          memory(AI_LIMITS.memoriesMax - i, `Điều cần nhớ số ${AI_LIMITS.memoriesMax - i}`, "2026-12-14T01:30:00.000Z"),
        ),
      };
    default:
      return isAiScenario(scenario) && scenario !== "ai-off"
        ? base
        : { ...base, consent: NOT_ASKED, used: 0, profile: DEFAULT_AI_COACH_PROFILE, memories: [] };
  }
}

const stores = new Map<MockScenario, AiMockStore>();

function toSettings(store: AiMockStore): AiSettings {
  const keySource = store.ownKey ? "own" : store.defaultAvailable ? "default" : "none";
  const limit = keySource === "own" ? 200 : 30;
  const now = Date.now();
  return {
    keySource,
    provider: store.ownKey?.provider ?? (store.defaultAvailable ? "anthropic" : null),
    model: store.ownKey?.model ?? (store.defaultAvailable ? "claude-sonnet-5-6" : null),
    ownKey: store.ownKey,
    defaultAvailable: store.defaultAvailable,
    providers: PROVIDERS,
    consent: store.consent,
    chatQuota: {
      limit,
      used: store.used,
      remaining: Math.max(0, limit - store.used),
      resetsAt: new Date(Date.parse(`${toVnDateKey(now)}T00:00:00+07:00`) + 24 * 60 * 60 * 1000).toISOString(),
    },
  };
}

const STATUS_OF_CODE: Partial<Record<AiChatErrorCode, number>> = { AI_RATE_LIMITED: 429, AI_UNAVAILABLE: 503 };

function aiError(aiCode: AiChatErrorCode): ApiClientError {
  const status = STATUS_OF_CODE[aiCode] ?? 400;
  return new ApiClientError({ kind: status === 429 ? "rate_limited" : "http", status, aiCode });
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Đã huỷ yêu cầu", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });

/** Câu mở đầu bản AI, dài hai dòng ở màn 402 để thấy chỗ giữ sẵn. */
const AI_HEADLINES: Record<AdviceWindow, string> = {
  morning: "Cơ thể đã hồi phục sau hai đêm ngắn, hợp với một buổi nặng",
  training: "Bạn còn đủ sức cho một buổi vừa trước giờ ăn tối",
  evening: "Ngày tập vừa sức, giữ đà bằng một đêm ngủ sớm",
};

const INSIGHTS: Record<AdviceWindow, Pick<AdviceInsight, "text" | "actions" | "workout" | "warnings">> = {
  morning: {
    text: "HRV đêm qua 64 ms, cao hơn nền 54 ms, và bạn đã ngủ bù sau hai đêm ngắn. Hôm nay hợp với buổi nặng nếu bạn kết thúc sớm, vì ba tuần nay các buổi tập sau 20:00 đều đi cùng giấc ngủ ngắn hơn khoảng 35 phút.",
    actions: ["Ra nắng 10 phút trong giờ đầu sau khi thức dậy", "Ngừng cà phê 8 giờ trước khi ngủ", "Đi ngủ lúc 22:18"],
    workout: {
      prescription: {
        sport: "running",
        label: "Chạy bộ",
        durationMin: { min: 45, max: 50 },
        intensity: { mode: "hr", zone: 4, bpm: { min: 151, max: 169 } },
        targetStrain: null,
        strainSoFar: null,
      },
      steps: ["Khởi động 12 phút chạy chậm", "4 hiệp, mỗi hiệp 4 phút ở vùng 4, nghỉ 3 phút đi bộ giữa các hiệp", "Thả lỏng 8 phút và giãn cơ chân"],
      reason: "Hồi phục 72% và HRV trên nền nên cơ thể chịu được một buổi nâng sức bền tim phổi.",
    },
    warnings: ["Bỏ hai hiệp cuối nếu nhịp thở không hạ sau khi nghỉ.", "Dừng tập và đi khám nếu đau ngực, choáng hoặc khó thở bất thường."],
  },
  training: {
    text: "Strain mới 6,2 trên mục tiêu 12,7–15,7, còn đủ chỗ cho một buổi vừa. Nhịp tim nghỉ 50 nhịp/phút, thấp hơn nền 2 nhịp, nên cơ thể đang sẵn sàng.",
    actions: ["Kết thúc trước 19:00", "Ăn bữa có đạm trong 1 giờ sau tập"],
    workout: {
      prescription: {
        sport: "cycling",
        label: "Đạp xe",
        durationMin: { min: 40, max: 45 },
        intensity: { mode: "hr", zone: 2, bpm: { min: 119, max: 137 } },
        targetStrain: null,
        strainSoFar: null,
      },
      steps: ["Khởi động 5 phút", "Đạp đều 30 phút ở vùng 2, vẫn nói chuyện được thành câu", "Thả lỏng 5 phút"],
      reason: "Buổi bền nhẹ vẫn thêm tải mà không lấn vào giấc ngủ tối nay.",
    },
    warnings: [],
  },
  evening: {
    text: "Hôm nay bạn đạt Strain 13,4, nằm trong mục tiêu, và đi 9.840 bước. Căng thẳng trung bình 28 thấp hơn cả tuần trước, nên tối nay ngủ sớm sẽ giữ được đà hồi phục.",
    actions: ["Đi ngủ lúc 22:18", "Bỏ màn hình từ 21:45"],
  },
};

function insightFor(window: AdviceWindow, store: AiMockStore, rewritten: boolean): AdviceInsight {
  const { provider, model } = toSettings(store);
  const { text, ...rest } = INSIGHTS[window];
  return {
    text: rewritten ? `Bản viết lại: ${text}` : text,
    ...rest,
    historyDays: store.consent.history ? 90 : 0,
    provider: provider ?? "anthropic",
    model: model ?? "claude-sonnet-5-6",
  };
}

const figure = (label: string, value: number, display: string) => ({ label, value, unit: null, display });
const section = (kind: DayAdvice["sections"][number]["kind"], title: string, lines: string[]) => ({
  kind,
  title,
  lines,
  reason: { text: "Hồi phục cao và tải tập đang cân bằng.", figures: [figure("Hồi phục", 72, "72%")] },
});

function mockAdvice(date: string, window: AdviceWindow, availableWindows: AdviceWindow[]): DayAdvice {
  const prescription = {
    sport: "running",
    label: "Chạy bộ",
    durationMin: { min: 45, max: 60 },
    intensity: { mode: "hr" as const, zone: 4, bpm: { min: 151, max: 169 } },
    targetStrain: { min: 12.7, max: 15.7 },
    strainSoFar: window === "training" ? 6.2 : null,
  };
  const training = section("training", "Hoạt động", ["Chạy bộ 45–60 phút vùng 4 (151–169 nhịp/phút)", "Còn thiếu 84 phút cường độ"]);
  const base = {
    date,
    window,
    availableWindows,
    source: "rules" as const,
    generatedAt: `${date}T07:02:00+07:00`,
    algoVersion: "1.8.0",
    alerts: [],
    safety: [],
  };
  if (window === "evening") {
    return {
      ...base,
      headline: "Ngày tập vừa đủ, tối nay ngủ sớm",
      sections: [],
      prescription: null,
      summary: {
        strain: { value: 13.4, target: { min: 12.7, max: 15.7 } },
        steps: 9840,
        intensityWeek: null,
        stressAvg: 28,
        energyNow: 34,
        activities: [{ label: "Chạy bộ buổi sáng", sport: "running", startTime: "06:12", durationMin: 48, strain: 11.2 }],
        journal: "missing",
        bedtime: "22:18",
        figures: [figure("Nhu cầu ngủ", 459, "7g39p")],
      },
    };
  }
  if (window === "training") {
    return { ...base, headline: "Còn đủ sức cho một buổi vừa", sections: [training], prescription, summary: null };
  }
  return {
    ...base,
    headline: "Hồi phục tốt: được tập chất lượng",
    sections: [
      training,
      section("nutrition", "Dinh dưỡng và nước", ["Uống khoảng 2.025 ml nước"]),
      section("sleep", "Giấc ngủ", ["Đi ngủ lúc 22:18 để đủ 7g39p"]),
      section("recovery", "Hồi phục", ["Chưa cần ngày nghỉ"]),
      section("stress", "Căng thẳng", ["Căng thẳng hôm qua thấp"]),
      section("habits", "Thói quen", ["Chưa có thói quen nào đủ dữ liệu"]),
    ],
    prescription,
    summary: null,
  };
}

function aiStatusOf(scenario: AiScenario, store: AiMockStore): AdviceAiStatus {
  const { keySource, ownKey, consent } = toSettings(store);
  if (!consent.processing) return "consent_required";
  if (keySource === "none") return "not_configured";
  if (ownKey && ownKey.status !== "active") return "error";
  return scenario === "ai-advice-quota" ? "quota" : "available";
}

/**
 * Màn Hôm nay của kịch bản `ai-*`: thêm lời khuyên theo khung (mặc định khung tối, để cả ba khung đều mở) cho hôm nay;
 * ngày khác là tổng kết. `ai-advice-ready` có sẵn nhận định.
 */
export function withMockAdvice(
  today: TodayResponse,
  scenario: MockScenario,
  { date, window }: { date?: string; window?: AdviceWindow } = {},
): TodayResponse {
  if (!isAiScenario(scenario)) return today;
  const store = initialStore(scenario);
  const current = toVnDateKey(Date.now());
  const day = date ?? current;
  // `ai-morning`: chỉ khung sáng đã mở, để đo màn đầu của buổi sáng.
  const available: AdviceWindow[] = day !== current ? ["evening"] : scenario === "ai-morning" ? ["morning"] : [...ADVICE_WINDOWS];
  const shown = window && available.includes(window) ? window : available.at(-1)!;
  const advice = mockAdvice(day, shown, available);
  if (scenario === "ai-advice-ready" || scenario === "ai-no-history") {
    return { ...today, advice: { ...advice, headline: AI_HEADLINES[shown], source: "llm", insight: insightFor(shown, store, false), aiStatus: "ready" } };
  }
  const isCurrent = day === current && shown === available.at(-1);
  return { ...today, advice: isCurrent ? { ...advice, aiStatus: aiStatusOf(scenario, store) } : advice };
}

type AiDataSource = Pick<
  DataSource,
  | "getAiSettings"
  | "saveAiConsent"
  | "saveAiKey"
  | "updateAiKeyModel"
  | "deleteAiKey"
  | "getAiCoachProfile"
  | "saveAiCoachProfile"
  | "getAiMemories"
  | "deleteAiMemory"
  | "requestAiAdvice"
>;

export function createMockAi(scenario: MockScenario, respond: <T>(compute: () => T) => Promise<T>): AiDataSource {
  const read = (): AiMockStore => {
    let store = stores.get(scenario);
    if (!store) {
      store = initialStore(scenario);
      stores.set(scenario, store);
    }
    return store;
  };
  const write = (patch: Partial<AiMockStore>): AiSettings => {
    const next = { ...read(), ...patch };
    stores.set(scenario, next);
    return toSettings(next);
  };
  const checkModel = (model: string) => {
    if (model === MOCK_AI_MISSING_MODEL) throw aiError("AI_MODEL_NOT_FOUND");
  };

  return {
    getAiSettings: () => respond(() => toSettings(read())),
    saveAiConsent: async (request) => {
      await sleep(300);
      return respond(() => {
        if (scenario === "ai-save-failed") throw new ApiClientError({ kind: "http", status: 500 });
        return write({ consent: { ...request, acceptedAt: new Date().toISOString() } });
      });
    },
    saveAiKey: async ({ provider, apiKey, model }) => {
      await sleep(MOCK_AI_CHECK_MS);
      return respond(() => {
        const failure = MOCK_AI_KEY_PREFIXES.find(([prefix]) => apiKey.toLowerCase().startsWith(prefix));
        if (failure) throw aiError(failure[1]);
        const chosen = model ?? PROVIDERS.find((option) => option.id === provider)!.defaultModel;
        checkModel(chosen);
        return write({
          ownKey: { provider, model: chosen, last4: apiKey.slice(-4), status: "active", lastCheckedAt: new Date().toISOString() },
        });
      });
    },
    updateAiKeyModel: async ({ model }) => {
      await sleep(MOCK_AI_CHECK_MS);
      return respond(() => {
        const { ownKey } = read();
        if (!ownKey) throw new ApiClientError({ kind: "http", status: 404, code: "NOT_FOUND" });
        checkModel(model);
        return write({ ownKey: { ...ownKey, model, status: "active", lastCheckedAt: new Date().toISOString() } });
      });
    },
    deleteAiKey: async () => {
      await sleep(300);
      return respond(() => {
        if (scenario === "ai-save-failed") throw new ApiClientError({ kind: "http", status: 500 });
        return write({ ownKey: null });
      });
    },
    getAiCoachProfile: () => respond(() => read().profile),
    saveAiCoachProfile: async (profile) => {
      await sleep(300);
      return respond(() => {
        if (scenario === "ai-save-failed") throw new ApiClientError({ kind: "http", status: 500 });
        write({ profile });
        return profile;
      });
    },
    getAiMemories: () =>
      respond(() => {
        if (scenario === "ai-memories-failed") throw new ApiClientError({ kind: "http", status: 500 });
        return read().memories;
      }),
    deleteAiMemory: async (id) => {
      await sleep(300);
      await respond(() => {
        if (scenario === "ai-save-failed") throw new ApiClientError({ kind: "http", status: 500 });
        write({ memories: read().memories.filter((item) => item.id !== id) });
      });
    },
    requestAiAdvice: async ({ date, window, force }: AiAdviceRequest, { signal } = {}) => {
      await sleep(MOCK_AI_ADVICE_MS, signal);
      return respond(() => {
        const store = read();
        const available: AdviceWindow[] = scenario === "ai-morning" ? ["morning"] : [...ADVICE_WINDOWS];
        const advice = mockAdvice(date, window, available);
        const failed = scenario === "ai-advice-error" || (force && scenario === "ai-no-history");
        if (failed && force) {
          return { ...advice, headline: AI_HEADLINES[window], source: "llm" as const, insight: insightFor(window, store, false), aiStatus: "error" as const };
        }
        if (failed) return { ...advice, aiStatus: "error" as const };
        return {
          ...advice,
          headline: AI_HEADLINES[window],
          source: "llm" as const,
          insight: insightFor(window, store, force === true),
          aiStatus: "ready" as const,
        };
      });
    },
  };
}
