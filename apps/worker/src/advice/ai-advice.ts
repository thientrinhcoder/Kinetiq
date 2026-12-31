// Nhận định AI của lời khuyên theo khung giờ (Spec §10.8), dùng chung cho `GET /api/today` (chỉ đọc), `POST
// /api/me/ai/advice` và job bản sáng. Bất biến: chưa đồng ý hay chưa có khoá thì không gọi hãng AI; không giữ transaction
// trong lúc chờ mạng; cảnh báo từ số đo, ghi chú an toàn và số trên thẻ luôn là của bản luật hiện tại; lượt chỉ được
// tính khi ghi kết quả, nên tiến trình bị tắt giữa chừng không để lại lượt treo và job chạy lại không mất lượt thứ hai.
import {
  AI_CONSENT_VERSION,
  DayAdviceSchema,
  insightUsesHistory,
  type AdviceAiStatus,
  type AdviceWindow,
  type DayAdvice,
  type RecommendationFacts,
} from "@kinetiq/contracts";
import {
  createAiClient,
  isProviderFailure,
  writeInsight,
  type AiClient,
  type AiCredentials,
  type InsightFailure,
  type InsightInput,
  type InsightResult,
} from "@kinetiq/agent";
import {
  addAiTokens,
  aiSettings,
  effectiveAiConsent,
  readAiKeyInfo,
  readAiSettings,
  readAiUsageCount,
  readSickDates,
  releaseAiUsage,
  setAiKeyStatus,
  takeAiUsage,
  withUserContext,
  type AiSettingsRow,
  type AiUsageRef,
  type Database,
  type UserTransaction,
} from "@kinetiq/db";
import { eq } from "drizzle-orm";
import { readAiAccess, type AiAccess, type AiAccessDenied } from "../ai/ai-access.js";
import { readStoredAdvice, restoreRules, saveAdvice, type StoredAdvice } from "./advice-store.js";
import { buildDayAdvice, type BuiltDayAdvice, readDayLimitFlags, readSafetyProfileVersioned, readTrainingLimits } from "./day-advice.js";
import { readDayFacts, type DayFacts } from "./day-facts.js";
import { readInsightHistory } from "./insight-history.js";
import { buildInsightInput, insightConfigHash, insightDataHash } from "./insight-input.js";

const MEMBER = "member" as const;

export interface AiAdviceDeps {
  encryptionKey: Buffer;
  env?: NodeJS.ProcessEnv;
  /** Mặc định bộ nối thật của hãng. */
  createClient?: (credentials: AiCredentials) => AiClient;
  log?: (message: string) => void;
}

export interface AdviceViewRequest {
  date: string;
  window: AdviceWindow;
  availableWindows: readonly AdviceWindow[];
  /** Hôm nay giờ Việt Nam. */
  today: string;
  generatedAt: string;
  /** Khung hiện tại của ngày lời khuyên: chỉ khung này xin được bản AI. */
  current: boolean;
}

/** Bản luật của khung và những gì cần để kiểm hay viết nhận định. */
export interface AdviceBase {
  rules: DayAdvice;
  facts: DayFacts | null;
  recommendationFacts: Record<string, unknown>;
  dataStatus: StoredAdvice["dataStatus"];
  profileVersion: string | null;
  stored: StoredAdvice | null;
}

interface AiState {
  settings: AiSettingsRow;
  access: AiAccess;
  /** `null` khi được phép gọi ngay. */
  blocked: Extract<AdviceAiStatus, "consent_required" | "not_configured" | "quota" | "error"> | null;
  /** `null` khi không có khoá nào dùng được. */
  configHash: string | null;
  dataHash: string;
}

export interface AdviceView {
  advice: DayAdvice;
  base: AdviceBase;
  ai: AiState | null;
}

const DENIED_STATUS: Record<AiAccessDenied, "consent_required" | "not_configured" | "error"> = {
  consent_required: "consent_required",
  not_configured: "not_configured",
  key_invalid: "error",
};

/** Khoá trong `facts` đã lưu: lúc dựng bản luật, nhật ký ngày đó có ghi ốm. */
const SICK_KEY = "sickJournal";
/** `facts` của bản luật kèm dấu ghi ốm, để biết bản sáng đã lưu có còn hợp với nhật ký không. */
export const factsToStore = ({ recommendation, facts }: Pick<BuiltDayAdvice, "recommendation" | "facts">): RecommendationFacts => ({
  ...recommendation.facts,
  ...(facts.recommendInput.sickJournal === true ? { [SICK_KEY]: true } : {}),
});

/**
 * Bản luật: bản sáng `ready` đã lưu giữ cố định cả ngày, còn lại dựng từ số hiện có. Ngoại lệ: hôm nay người dùng ghi hay
 * bỏ ghi ốm sau khi lưu thì dựng lại, để thẻ không khuyên người đang ốm tập nặng.
 */
export async function readAdviceBase(tx: UserTransaction, userId: string, request: AdviceViewRequest, facts?: DayFacts): Promise<AdviceBase> {
  const { date, window, availableWindows, today, generatedAt } = request;
  const stored = await readStoredAdvice(tx, userId, date, window);
  const sickChanged = async (saved: Record<string, unknown>) =>
    date === today && (await readSickDates(tx, userId, date, date)).has(date) !== (saved[SICK_KEY] === true);
  const fixed = window === "morning" && stored?.dataStatus === "ready" && !(await sickChanged(stored.facts)) ? restoreRules(stored) : null;
  if (stored !== null && fixed !== null) {
    const { version } = await readSafetyProfileVersioned(tx, userId);
    return {
      rules: { ...fixed, availableWindows: [...availableWindows] },
      facts: facts ?? null,
      recommendationFacts: stored.facts,
      dataStatus: "ready",
      profileVersion: version,
      stored,
    };
  }
  const built = await buildDayAdvice(tx, userId, { date, window, availableWindows, today, generatedAt }, facts);
  return {
    rules: built.advice,
    facts: built.facts,
    recommendationFacts: factsToStore(built) as unknown as Record<string, unknown>,
    dataStatus: built.recommendation.status,
    profileVersion: built.profileVersion,
    stored,
  };
}

async function readAiState(tx: UserTransaction, userId: string, today: string, base: AdviceBase, deps: AiAdviceDeps): Promise<AiState> {
  const settings = await readAiSettings(tx, userId);
  const access = await readAiAccess(tx, userId, deps);
  const flags = await readDayLimitFlags(tx, userId, base.rules.date, base.facts);
  const dataHash = insightDataHash(base.rules, base.facts, base.dataStatus === "ready", base.profileVersion, flags);
  if (!access.ok) return { settings, access, blocked: DENIED_STATUS[access.reason], configHash: null, dataHash };
  const used = await readAiUsageCount(tx, { userId, day: today, kind: "advice" });
  return {
    settings,
    access,
    blocked: used >= access.limits.advice ? "quota" : null,
    configHash: insightConfigHash(access.credentials, access.historyAllowed, settings),
    dataHash,
  };
}

/** Nhận định đã lưu còn dùng được: người dùng vẫn cho phép, số chưa đổi và (ở khung hiện tại) lựa chọn chưa đổi. */
function storedInsightValid({ stored }: AdviceBase, ai: AiState, current: boolean): boolean {
  if (stored?.advice.source !== "llm" || !stored.advice.insight || !stored.inputHash) return false;
  const consent = effectiveAiConsent(ai.settings, AI_CONSENT_VERSION);
  if (!consent.processing || (insightUsesHistory(stored.advice.insight) && !consent.history)) return false;
  const [data, config] = stored.inputHash.split(":");
  return data === ai.dataHash && (!current || ai.configHash === null || config === ai.configHash);
}

/** Đặt chữ AI đã lưu lên bản luật hiện tại; buổi tập AI soạn nằm trong `insight`, số và cảnh báo của bản luật luôn mới. */
function withStoredInsight(rules: DayAdvice, stored: DayAdvice): DayAdvice {
  const reasons = new Map(stored.sections.map((s) => [s.kind, s.reason.text]));
  return DayAdviceSchema.parse({
    ...rules,
    source: "llm",
    headline: stored.headline,
    generatedAt: stored.generatedAt,
    sections:
      rules.window === "morning" ? rules.sections.map((s) => ({ ...s, reason: { ...s.reason, text: reasons.get(s.kind) ?? s.reason.text } })) : rules.sections,
    insight: stored.insight,
  });
}

async function resolveStatus(tx: UserTransaction, userId: string, base: AdviceBase, ai: AiState): Promise<AdviceAiStatus> {
  if (ai.blocked !== null) return ai.blocked;
  // Khoá riêng hết tiền: không tự gọi tiếp cho tới khi người dùng thử lại.
  if (ai.access.ok && ai.access.credentials.source === "own" && (await readAiKeyInfo(tx, userId))?.status !== "active") return "error";
  // Lần viết gần nhất với đúng đầu vào này đã bị loại.
  if (base.stored?.advice.source === "rules" && base.stored.inputHash === `${ai.dataHash}:${ai.configHash}`) return "error";
  return "available";
}

/**
 * Lời khuyên để hiện của một khung: bản AI đã lưu khi còn khớp, không thì bản luật. Không gọi hãng AI. Lỗi ở phần AI không
 * làm mất lời khuyên: trả bản luật không có `aiStatus`.
 */
export async function readAdviceView(
  tx: UserTransaction,
  userId: string,
  request: AdviceViewRequest,
  deps: AiAdviceDeps,
  facts?: DayFacts,
): Promise<AdviceView> {
  const base = await readAdviceBase(tx, userId, request, facts);
  try {
    return await tx.transaction(async (sp) => {
      const ai = await readAiState(sp, userId, request.today, base, deps);
      if (base.stored !== null && storedInsightValid(base, ai, request.current)) {
        const advice = withStoredInsight(base.rules, base.stored.advice);
        return { advice: request.current ? { ...advice, aiStatus: "ready" as const } : advice, base, ai };
      }
      if (!request.current) return { advice: base.rules, base, ai };
      return { advice: { ...base.rules, aiStatus: await resolveStatus(sp, userId, base, ai) }, base, ai };
    });
  } catch (err) {
    // Không ghi `message`: lỗi truy vấn hay lỗi schema kèm dữ liệu.
    deps.log?.(`không đọc được trạng thái AI (${err instanceof Error ? err.name : "lỗi"})`);
    return { advice: base.rules, base, ai: null };
  }
}

/** Một lượt được phép gọi hãng AI. Chưa tính vào bộ đếm: `settleInsight` tính khi có kết quả. */
export interface PendingInsight {
  input: InsightInput;
  credentials: AiCredentials;
  usage: AiUsageRef;
  limit: number;
  inputHash: string;
}

/** Vì sao không gọi hãng AI. */
export type InsightSkip = AiAccessDenied | "quota";

/**
 * Kiểm còn lượt và gom đầu vào. Chỉ đọc lịch sử khi người dùng cho phép. Mỗi người có tối đa một lượt từ API (`inFlight`)
 * và một từ job sáng chạy cùng lúc, nên kiểm trước rồi tính sau vượt giới hạn nhiều nhất một lời gọi.
 */
async function openInsight(
  tx: UserTransaction,
  userId: string,
  today: string,
  base: AdviceBase,
  ai: AiState,
): Promise<PendingInsight | InsightSkip> {
  if (!ai.access.ok) return ai.access.reason;
  if (ai.blocked === "quota") return "quota";
  const { date } = base.rules;
  const facts = base.facts ?? (await readDayFacts(tx, userId, date));
  const history = ai.access.historyAllowed ? await readInsightHistory(tx, userId, date) : null;
  const training = await readTrainingLimits(tx, userId, date, facts.recommendInput.baselines.restingHr.mu);
  const limits = { ...training, ...(await readDayLimitFlags(tx, userId, date, facts)) };
  return {
    input: buildInsightInput(base.rules, facts, ai.settings, ai.access.historyAllowed, history, limits),
    credentials: ai.access.credentials,
    usage: { userId, day: today, kind: "advice" },
    limit: ai.access.limits.advice,
    inputHash: `${ai.dataHash}:${ai.configHash}`,
  };
}

/** Như `openInsight`, cho nơi chưa đọc trạng thái AI (job bản sáng). */
export async function prepareInsight(
  tx: UserTransaction,
  userId: string,
  today: string,
  base: AdviceBase,
  deps: AiAdviceDeps,
): Promise<PendingInsight | InsightSkip> {
  return openInsight(tx, userId, today, base, await readAiState(tx, userId, today, base, deps));
}

/** Gọi hãng AI, ngoài mọi transaction. Không ném. Trước lần viết lại, quyền và khoá được đọc lại từ DB. */
export async function runInsight(db: Database, userId: string, pending: PendingInsight, deps: AiAdviceDeps): Promise<InsightResult> {
  let client: AiClient;
  try {
    client = (deps.createClient ?? createAiClient)(pending.credentials);
  } catch {
    return { ok: false, reason: "AI_UNAVAILABLE", usage: { inputTokens: 0, outputTokens: 0 }, refundable: true };
  }
  const mayContinue = async () =>
    (await withUserContext(db, { userId, role: MEMBER }, (tx) => insightRevoked(tx, userId, pending, deps))) === null;
  return writeInsight(pending.input, client, deps.log, mayContinue);
}

/** Vì sao chữ vừa viết không được lưu: người dùng đã rút quyền, hay đã đổi khoá, hãng hoặc mô hình trong lúc chờ. */
export type InsightRevoked = "consent_required" | "key_changed";

/**
 * Quyền dùng dữ liệu và chữ của lượt đang chạy: hỏi trước lần gửi thứ hai và đọc lại trong đúng transaction sẽ ghi chữ.
 * Khoá chia sẻ dòng `ai_settings` tới hết transaction: lượt rút đồng ý (sửa dòng này rồi xoá bản AI) hoặc đã xong và được thấy ở đây, hoặc phải chờ và xoá luôn dòng sắp ghi.
 */
async function insightRevoked(tx: UserTransaction, userId: string, pending: PendingInsight, deps: AiAdviceDeps): Promise<InsightRevoked | null> {
  await tx.select({ userId: aiSettings.userId }).from(aiSettings).where(eq(aiSettings.userId, userId)).for("share");
  const access = await readAiAccess(tx, userId, deps);
  if (!access.ok) return access.reason === "consent_required" ? "consent_required" : "key_changed";
  if (pending.input.historyAllowed && !access.historyAllowed) return "consent_required";
  const { provider, model, apiKey, source } = pending.credentials;
  const now = access.credentials;
  return now.provider === provider && now.model === model && now.apiKey === apiKey && now.source === source ? null : "key_changed";
}

/**
 * Ghi sổ sau lời gọi: tính lượt (trừ khi hãng hỏng mà chưa sinh chữ nào), token, trạng thái khoá riêng.
 * Trả `null` khi được phép lưu trong cùng transaction, không thì lý do phải bỏ chữ vừa viết.
 */
export async function settleInsight(
  tx: UserTransaction,
  userId: string,
  pending: PendingInsight,
  result: InsightResult,
  deps: AiAdviceDeps,
): Promise<InsightRevoked | null> {
  // Tính rồi trả thay vì bỏ qua: token cộng vào dòng của ngày, dòng đó phải có trước.
  const counted = await takeAiUsage(tx, pending.usage, pending.limit);
  if (result.usage.inputTokens + result.usage.outputTokens > 0) await addAiTokens(tx, pending.usage, result.usage);
  if (counted !== null && !result.ok && result.refundable) await releaseAiUsage(tx, pending.usage);
  const revoked = await insightRevoked(tx, userId, pending, deps);
  // Đã đổi khoá trong lúc chờ thì không gán kết quả của khoá cũ cho khoá mới.
  if (pending.credentials.source === "own" && revoked !== "key_changed") {
    const reason = result.ok ? null : result.reason;
    const status = result.ok ? "active" : reason === "AI_KEY_INVALID" ? "invalid" : reason === "AI_KEY_NO_CREDIT" ? "no_credit" : null;
    if (status !== null && status !== (await readAiKeyInfo(tx, userId))?.status) await setAiKeyStatus(tx, userId, status);
  }
  return revoked;
}

/**
 * Vân tay đi cùng bản luật khi nhận định hỏng: bộ kiểm loại hay hãng từ chối thì đánh dấu để không tự viết lại cùng đầu
 * vào; lỗi tạm thời và lỗi khoá thì `null`.
 */
export function failedInputHash(reason: InsightFailure, inputHash: string): string | null {
  return isProviderFailure(reason) && reason !== "AI_REFUSED" && reason !== "AI_MODEL_NOT_FOUND" ? null : inputHash;
}

/** Lượt đang viết theo người, ngày, khung: yêu cầu đến sau chờ cùng kết quả. Mỗi máy chủ chạy một tiến trình API. */
const inFlight = new Map<string, Promise<DayAdvice>>();

/**
 * Lời khuyên của khung hiện tại, viết nhận định khi chưa có bản còn khớp hoặc khi `force`. Hỏng vì lý do nào cũng trả lời
 * khuyên dùng được kèm `aiStatus`.
 */
export function requestAiAdvice(
  db: Database,
  userId: string,
  request: AdviceViewRequest,
  force: boolean,
  deps: AiAdviceDeps,
): Promise<DayAdvice> {
  const key = `${userId}:${request.date}:${request.window}`;
  const running = inFlight.get(key);
  if (running) return running;
  const run = generate(db, userId, request, force, deps).finally(() => inFlight.delete(key));
  inFlight.set(key, run);
  return run;
}

async function generate(db: Database, userId: string, request: AdviceViewRequest, force: boolean, deps: AiAdviceDeps): Promise<DayAdvice> {
  const user = { userId, role: MEMBER };
  const first = await withUserContext(db, user, async (tx) => {
    const view = await readAdviceView(tx, userId, request, deps);
    if (view.ai === null) return { advice: { ...view.advice, aiStatus: "error" as const }, pending: null };
    if (!force && view.advice.aiStatus === "ready") return { advice: view.advice, pending: null };
    const pending = await openInsight(tx, userId, request.today, view.base, view.ai);
    if (typeof pending !== "string") return { ...view, pending };
    const aiStatus = pending === "quota" ? pending : DENIED_STATUS[pending];
    return { advice: { ...view.advice, aiStatus }, pending: null };
  });
  if (first.pending === null) return first.advice;
  const { pending, base } = first;

  const result = await runInsight(db, userId, pending, deps);
  return withUserContext(db, user, async (tx) => {
    const revoked = await settleInsight(tx, userId, pending, result, deps);
    const { version } = await readSafetyProfileVersioned(tx, userId);
    if (revoked === null && version === base.profileVersion) {
      const facts = base.recommendationFacts as unknown as RecommendationFacts;
      const row = { facts, dataStatus: base.dataStatus, rules: base.rules };
      if (result.ok) {
        const advice = { ...result.advice, generatedAt: request.generatedAt };
        await saveAdvice(tx, userId, { ...row, advice, model: pending.credentials.model, inputHash: pending.inputHash });
      } else if (first.advice.aiStatus !== "ready") {
        // Có nhận định cũ còn dùng được thì giữ nguyên.
        const inputHash = failedInputHash(result.reason, pending.inputHash);
        if (inputHash !== null) await saveAdvice(tx, userId, { ...row, advice: base.rules, model: null, inputHash });
      }
    }
    const { advice } = await readAdviceView(tx, userId, request, deps);
    // Quyền hay khoá đổi giữa chừng: trạng thái hiện tại nói đúng hơn kết quả của lượt cũ.
    return result.ok || revoked !== null ? advice : { ...advice, aiStatus: "error" };
  });
}
