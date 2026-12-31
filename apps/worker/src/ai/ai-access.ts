// Quyền dùng AI của một người, dùng chung cho API và worker: đã đồng ý chưa, dùng khoá nào, giới hạn bao nhiêu lượt.
// Khoá riêng hỏng thì báo lỗi, không âm thầm chuyển sang khoá máy chủ: dữ liệu sẽ tới hãng người dùng không chọn.
import { AI_CONSENT_VERSION } from "@kinetiq/contracts";
import { readDefaultAiCredentials, type AiCredentials } from "@kinetiq/agent";
import { effectiveAiConsent, readAiKey, readAiSettings, type AiUsageKind, type UserTransaction } from "@kinetiq/db";

export type AiAccessDenied = "consent_required" | "not_configured" | "key_invalid";

export type AiAccess =
  | { ok: true; credentials: AiCredentials; historyAllowed: boolean; limits: Record<AiUsageKind, number> }
  | { ok: false; reason: AiAccessDenied };

const DEFAULT_LIMITS: Record<AiUsageKind, number> = { chat: 30, advice: 10 };
/** Khoá riêng: người dùng tự trả tiền, chỉ chặn vòng lặp hỏng. */
const OWN_KEY_LIMITS: Record<AiUsageKind, number> = { chat: 200, advice: 40 };

function readLimit(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 10_000) throw new Error(`${name} phải là số nguyên từ 1 tới 10000`);
  return value;
}

/** Số lượt tối đa mỗi người mỗi ngày giờ Việt Nam. */
export function readAiLimits(source: AiCredentials["source"], env: NodeJS.ProcessEnv = process.env): Record<AiUsageKind, number> {
  if (source === "own") return OWN_KEY_LIMITS;
  return {
    chat: readLimit(env, "AI_CHAT_DAILY_LIMIT", DEFAULT_LIMITS.chat),
    advice: readLimit(env, "AI_ADVICE_DAILY_LIMIT", DEFAULT_LIMITS.advice),
  };
}

export async function readAiAccess(
  tx: UserTransaction,
  userId: string,
  { encryptionKey, env = process.env }: { encryptionKey: Buffer; env?: NodeJS.ProcessEnv },
): Promise<AiAccess> {
  const consent = effectiveAiConsent(await readAiSettings(tx, userId), AI_CONSENT_VERSION);
  if (!consent.processing) return { ok: false, reason: "consent_required" };
  const own = await readAiKey(tx, userId, encryptionKey);
  if (own?.status === "invalid") return { ok: false, reason: "key_invalid" };
  const credentials: AiCredentials | null = own
    ? { provider: own.provider, model: own.model, apiKey: own.apiKey, source: "own" }
    : readDefaultAiCredentials(env);
  if (credentials === null) return { ok: false, reason: "not_configured" };
  return { ok: true, credentials, historyAllowed: consent.history, limits: readAiLimits(credentials.source, env) };
}
