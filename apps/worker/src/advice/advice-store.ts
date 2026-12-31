// Lưu và đọc lời khuyên theo khung giờ (`recommendations`) và cảnh báo chủ động (`proactive_alerts`), Spec §10.8, §10.10.
// Mọi lệnh chạy trên `tx` của `withUserContext` của chính người sở hữu (RLS).
import {
  DayAdviceSchema,
  PROACTIVE_ALERT_CODES,
  type AdviceWindow,
  type DayAdvice,
  type ProactiveAlertCode,
  type RecommendationAlert,
  type RecommendationFacts,
} from "@kinetiq/contracts";
import { proactiveAlerts, recommendations, type AdviceDataStatusValue, type UserTransaction } from "@kinetiq/db";
import { renderProactiveAlertMessage } from "@kinetiq/agent";
import { and, eq, sql } from "drizzle-orm";

const MORNING = "morning";

/** Chữ của bản luật bị chữ AI thay, giữ cạnh `facts` để dựng lại đúng bản sáng đã cố định khi nhận định hết hiệu lực. */
const RULES_TEXT_KEY = "rulesText";
interface RulesText {
  headline: string;
  reasons: string[];
}

/** Lời khuyên đã lưu của một khung và `facts` đi kèm. */
export interface StoredAdvice {
  advice: DayAdvice;
  facts: Record<string, unknown>;
  model: string | null;
  /** `ready`: sinh lúc đã có Hồi phục đêm qua, bản sáng giữ cố định cả ngày; `insufficient_data`: bản lùi. */
  dataStatus: AdviceDataStatusValue;
  /** Vân tay đầu vào của nhận định AI; ở bản luật là đầu vào mà lần viết gần nhất đã hỏng. */
  inputHash: string | null;
}

/** Lời khuyên cần lưu. `rules` là bản luật đứng sau `advice` (chính nó khi không có chữ AI). */
export interface AdviceToSave {
  advice: DayAdvice;
  rules: DayAdvice;
  facts: RecommendationFacts;
  model: string | null;
  dataStatus: AdviceDataStatusValue;
  inputHash: string | null;
}

/**
 * Cách ghi đè dòng đã có: `replace` (lượt trước tin sáng) ghi đè trừ khi làm bản `ready` lùi về bản thiếu dữ liệu;
 * `upgrade` (sinh lại khi dữ liệu về muộn) chỉ ghi đè bản thiếu dữ liệu, bản `ready` giữ cố định.
 */
export type SaveMorningMode = "replace" | "upgrade";

/**
 * Upsert theo `(user_id, date, window)`: sinh lại cùng ngày thì ghi đè, không thêm dòng. `facts` là `Recommendation.facts`
 * cùng ngày. Trả `false` khi bản sáng đã có được giữ nguyên theo `mode`.
 */
export async function saveAdvice(
  tx: UserTransaction,
  userId: string,
  { advice, rules, facts, model, dataStatus, inputHash }: AdviceToSave,
  mode: SaveMorningMode = "replace",
): Promise<boolean> {
  if ((advice.source === "llm") !== (model !== null)) throw new Error("Bản llm cần model, bản rules không có model");
  const { aiStatus: _computedOnRead, ...payload } = advice;
  const rulesText: RulesText = { headline: rules.headline, reasons: rules.sections.map((s) => s.reason.text) };
  const row = {
    userId,
    date: advice.date,
    window: advice.window,
    source: advice.source,
    model,
    payload: payload as unknown as Record<string, unknown>,
    facts: { ...(facts as unknown as Record<string, unknown>), ...(advice.source === "llm" ? { [RULES_TEXT_KEY]: rulesText } : {}) },
    algoVersion: advice.algoVersion,
    generatedAt: new Date(advice.generatedAt),
    dataStatus,
    inputHash,
  };
  const existingInsufficient = eq(recommendations.dataStatus, "insufficient_data");
  const { userId: _user, date: _date, window: _window, ...set } = row;
  const written = await tx
    .insert(recommendations)
    .values(row)
    .onConflictDoUpdate({
      target: [recommendations.userId, recommendations.date, recommendations.window],
      set,
      where: advice.window === MORNING && (mode === "upgrade" || dataStatus !== "ready") ? existingInsufficient : undefined,
    })
    .returning({ date: recommendations.date });
  return written.length > 0;
}

/** Lời khuyên đã lưu của `date` ở `window`; `null` khi chưa có hoặc dòng không qua hợp đồng (ghi cảnh báo, không in nội dung). */
export async function readStoredAdvice(tx: UserTransaction, userId: string, date: string, window: AdviceWindow): Promise<StoredAdvice | null> {
  const [row] = await tx
    .select({
      payload: recommendations.payload,
      facts: recommendations.facts,
      model: recommendations.model,
      dataStatus: recommendations.dataStatus,
      inputHash: recommendations.inputHash,
    })
    .from(recommendations)
    .where(and(eq(recommendations.userId, userId), eq(recommendations.date, date), eq(recommendations.window, window)));
  if (!row) return null;
  const parsed = DayAdviceSchema.safeParse(row.payload);
  if (!parsed.success || parsed.data.window !== window) {
    console.warn(`[advice] Bỏ bản ${window} ${date} không qua hợp đồng DayAdvice.`);
    return null;
  }
  return {
    advice: parsed.data,
    facts: row.facts,
    model: row.model,
    dataStatus: row.dataStatus === "ready" ? "ready" : "insufficient_data",
    inputHash: row.inputHash,
  };
}

/** Bản luật đứng sau bản đã lưu; `null` với bản AI cũ không giữ chữ của luật, khi đó phải dựng lại. */
export function restoreRules({ advice, facts }: StoredAdvice): DayAdvice | null {
  if (advice.source === "rules") return advice;
  const text = facts[RULES_TEXT_KEY] as RulesText | undefined;
  if (text === undefined || text.reasons.length !== advice.sections.length) return null;
  const { insight: _insight, ...rest } = advice;
  return {
    ...rest,
    source: "rules",
    headline: text.headline,
    sections: advice.sections.map((s, i) => ({ ...s, reason: { ...s.reason, text: text.reasons[i]! } })),
  };
}

/** Trạng thái dữ liệu của bản sáng đã lưu ngày `date`; `null` khi chưa có bản. Chỉ đọc một cột, không đọc nội dung. */
export async function readMorningAdviceStatus(tx: UserTransaction, userId: string, date: string): Promise<AdviceDataStatusValue | null> {
  const [row] = await tx
    .select({ dataStatus: recommendations.dataStatus })
    .from(recommendations)
    .where(and(eq(recommendations.userId, userId), eq(recommendations.date, date), eq(recommendations.window, MORNING)));
  if (!row) return null;
  return row.dataStatus === "ready" ? "ready" : "insufficient_data";
}

const isProactive = (alert: RecommendationAlert): alert is RecommendationAlert & { code: ProactiveAlertCode } =>
  (PROACTIVE_ALERT_CODES as readonly string[]).includes(alert.code);

/**
 * Upsert một dòng `proactive_alerts` cho mỗi mã khuyên đi khám hoặc `illness` đang bật trong ngày, khoá
 * `(user_id, date, code)`: chạy lại cùng ngày cập nhật chuỗi số và chữ tin, giữ `created_at` của lần đầu. Trả số mã đã ghi.
 */
export async function saveProactiveAlerts(
  tx: UserTransaction,
  userId: string,
  date: string,
  alerts: readonly RecommendationAlert[],
): Promise<ProactiveAlertCode[]> {
  const codes: ProactiveAlertCode[] = [];
  for (const alert of alerts) {
    if (!isProactive(alert)) continue;
    const messageText = renderProactiveAlertMessage(date, alert);
    await tx
      .insert(proactiveAlerts)
      .values({ userId, date, code: alert.code, payload: alert as unknown as Record<string, unknown>, messageText })
      .onConflictDoUpdate({
        target: [proactiveAlerts.userId, proactiveAlerts.date, proactiveAlerts.code],
        set: { payload: sql`excluded.payload`, messageText: sql`excluded.message_text` },
      });
    codes.push(alert.code);
  }
  return codes;
}
