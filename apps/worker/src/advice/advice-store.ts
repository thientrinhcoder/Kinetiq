// Lưu và đọc lời khuyên buổi sáng (`recommendations`) và cảnh báo chủ động (`proactive_alerts`), Spec §10.8, §10.10.
// Mọi lệnh chạy trên `tx` của `withUserContext` của chính người sở hữu (RLS).
import {
  DayAdviceSchema,
  PROACTIVE_ALERT_CODES,
  type DayAdvice,
  type ProactiveAlertCode,
  type RecommendationAlert,
  type RecommendationFacts,
} from "@kinetiq/contracts";
import { proactiveAlerts, recommendations, type AdviceDataStatusValue, type UserTransaction } from "@kinetiq/db";
import { renderProactiveAlertMessage } from "@kinetiq/agent";
import { and, eq, sql } from "drizzle-orm";

const MORNING = "morning";

/** Bản sáng đã lưu và `facts` đi kèm. */
export interface StoredMorningAdvice {
  advice: DayAdvice;
  facts: Record<string, unknown>;
  model: string | null;
  /** `ready`: sinh lúc đã có Hồi phục đêm qua, giữ cố định cả ngày; `insufficient_data`: bản lùi. */
  dataStatus: AdviceDataStatusValue;
}

/**
 * Cách ghi đè dòng đã có: `replace` (lượt trước tin sáng) ghi đè trừ khi làm bản `ready` lùi về bản thiếu dữ liệu;
 * `upgrade` (sinh lại khi dữ liệu về muộn) chỉ ghi đè bản thiếu dữ liệu, bản `ready` giữ cố định.
 */
export type SaveMorningMode = "replace" | "upgrade";

/**
 * Upsert bản sáng theo `(user_id, date, 'morning')`: sinh lại cùng ngày thì ghi đè, không thêm dòng. `facts` là
 * `Recommendation.facts` cùng ngày, để tin Telegram và bộ kiểm số dùng đúng số đã dựng thẻ. Trả `false` khi dòng đã
 * có được giữ nguyên theo `mode`.
 */
export async function saveMorningAdvice(
  tx: UserTransaction,
  userId: string,
  advice: DayAdvice,
  facts: RecommendationFacts,
  model: string | null,
  dataStatus: AdviceDataStatusValue,
  mode: SaveMorningMode = "replace",
): Promise<boolean> {
  if (advice.window !== MORNING) throw new Error("Chỉ lưu bản lời khuyên khung morning");
  if ((advice.source === "llm") !== (model !== null)) throw new Error("Bản llm cần model, bản rules không có model");
  const row = {
    userId,
    date: advice.date,
    window: MORNING,
    source: advice.source,
    model,
    payload: advice as unknown as Record<string, unknown>,
    facts: facts as unknown as Record<string, unknown>,
    algoVersion: advice.algoVersion,
    generatedAt: new Date(advice.generatedAt),
    dataStatus,
  };
  const existingInsufficient = eq(recommendations.dataStatus, "insufficient_data");
  const written = await tx
    .insert(recommendations)
    .values(row)
    .onConflictDoUpdate({
      target: [recommendations.userId, recommendations.date, recommendations.window],
      set: {
        source: row.source,
        model: row.model,
        payload: row.payload,
        facts: row.facts,
        algoVersion: row.algoVersion,
        generatedAt: row.generatedAt,
        dataStatus: row.dataStatus,
      },
      where: mode === "upgrade" || dataStatus !== "ready" ? existingInsufficient : undefined,
    })
    .returning({ date: recommendations.date });
  return written.length > 0;
}

/** Bản sáng đã lưu của `date`; `null` khi chưa có hoặc dòng không qua hợp đồng (ghi cảnh báo, không in nội dung). */
export async function readMorningAdvice(tx: UserTransaction, userId: string, date: string): Promise<StoredMorningAdvice | null> {
  const [row] = await tx
    .select({
      payload: recommendations.payload,
      facts: recommendations.facts,
      model: recommendations.model,
      dataStatus: recommendations.dataStatus,
    })
    .from(recommendations)
    .where(and(eq(recommendations.userId, userId), eq(recommendations.date, date), eq(recommendations.window, MORNING)));
  if (!row) return null;
  const parsed = DayAdviceSchema.safeParse(row.payload);
  if (!parsed.success || parsed.data.window !== MORNING) {
    console.warn(`[advice] Bỏ bản sáng ${date} không qua hợp đồng DayAdvice.`);
    return null;
  }
  return { advice: parsed.data, facts: row.facts, model: row.model, dataStatus: row.dataStatus === "ready" ? "ready" : "insufficient_data" };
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
