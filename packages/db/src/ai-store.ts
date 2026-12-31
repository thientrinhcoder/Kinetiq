// Kho của trợ lý AI: đồng ý và hồ sơ (`ai_settings`), khoá riêng đã mã hoá (`ai_keys`), bộ đếm lượt (`ai_usage`).
// Mọi hàm chạy trên `tx` của `withUserContext` của chính chủ dòng; vai trò admin cũng không đọc được dòng người khác.
import { and, eq, lt, sql } from "drizzle-orm";
import {
  aiKeyStatuses,
  aiKeys,
  aiProviders,
  aiSettings,
  aiUsage,
  type AiKeyStatusValue,
  type AiProviderValue,
  type AiUsageKind,
} from "./schema/health.js";
import { decryptSecret, encryptSecret } from "./secret-cipher.js";
import type { UserTransaction } from "./with-user-context.js";

export interface AiSettingsRow {
  consentProcessing: boolean;
  consentHistory: boolean;
  consentVersion: string | null;
  consentAt: Date | null;
  goal: string | null;
  addressForm: string;
}

/** Cài đặt của người dùng; chưa có dòng là chưa đồng ý gì. */
export async function readAiSettings(tx: UserTransaction, userId: string): Promise<AiSettingsRow> {
  const [row] = await tx
    .select({
      consentProcessing: aiSettings.consentProcessing,
      consentHistory: aiSettings.consentHistory,
      consentVersion: aiSettings.consentVersion,
      consentAt: aiSettings.consentAt,
      goal: aiSettings.goal,
      addressForm: aiSettings.addressForm,
    })
    .from(aiSettings)
    .where(eq(aiSettings.userId, userId));
  return row ?? { consentProcessing: false, consentHistory: false, consentVersion: null, consentAt: null, goal: null, addressForm: "ban" };
}

/** Sự đồng ý còn hiệu lực: chỉ tính khi đúng phiên bản thông báo hiện hành. */
export function effectiveAiConsent(row: AiSettingsRow, currentVersion: string): { processing: boolean; history: boolean } {
  const processing = row.consentProcessing && row.consentVersion === currentVersion;
  return { processing, history: processing && row.consentHistory };
}

export async function saveAiConsent(
  tx: UserTransaction,
  userId: string,
  consent: { processing: boolean; history: boolean; version: string },
  now: Date = new Date(),
): Promise<void> {
  const set = {
    consentProcessing: consent.processing,
    consentHistory: consent.processing && consent.history,
    consentVersion: consent.version,
    consentAt: now,
    updatedAt: now,
  };
  await tx.insert(aiSettings).values({ userId, ...set }).onConflictDoUpdate({ target: aiSettings.userId, set });
}

export async function saveAiCoachProfile(
  tx: UserTransaction,
  userId: string,
  profile: { goal: string | null; addressForm: string },
): Promise<void> {
  const set = { goal: profile.goal, addressForm: profile.addressForm, updatedAt: new Date() };
  await tx.insert(aiSettings).values({ userId, ...set }).onConflictDoUpdate({ target: aiSettings.userId, set });
}

/** AAD gắn bản mã với người và nhà cung cấp: chép dòng sang người khác hay đổi hãng thì giải mã lỗi. */
export function aiKeyAad(userId: string, provider: AiProviderValue): string {
  return `${userId}:ai:${provider}`;
}

/** Phần khoá được phép hiện cho người dùng. */
export interface AiKeyInfo {
  provider: AiProviderValue;
  model: string;
  last4: string;
  status: AiKeyStatusValue;
  lastCheckedAt: Date;
}

const infoColumns = {
  provider: aiKeys.provider,
  model: aiKeys.model,
  last4: aiKeys.keyLast4,
  status: aiKeys.status,
  lastCheckedAt: aiKeys.lastCheckedAt,
};

function asInfo(row: { provider: string; model: string; last4: string; status: string; lastCheckedAt: Date }): AiKeyInfo {
  if (!aiProviders.includes(row.provider as AiProviderValue)) throw new Error("ai_keys có provider không hợp lệ");
  if (!aiKeyStatuses.includes(row.status as AiKeyStatusValue)) throw new Error("ai_keys có status không hợp lệ");
  return { ...row, provider: row.provider as AiProviderValue, status: row.status as AiKeyStatusValue };
}

export async function readAiKeyInfo(tx: UserTransaction, userId: string): Promise<AiKeyInfo | null> {
  const [row] = await tx.select(infoColumns).from(aiKeys).where(eq(aiKeys.userId, userId));
  return row ? asInfo(row) : null;
}

/** Đọc và giải mã khoá của người dùng; `null` khi chưa có. Kết quả chỉ ở trong bộ nhớ, không log. */
export async function readAiKey(
  tx: UserTransaction,
  userId: string,
  encryptionKey: Buffer,
): Promise<(AiKeyInfo & { apiKey: string }) | null> {
  const [row] = await tx
    .select({ ...infoColumns, ciphertext: aiKeys.encryptedKey, iv: aiKeys.keyIv })
    .from(aiKeys)
    .where(eq(aiKeys.userId, userId));
  if (!row) return null;
  const { ciphertext, iv, ...rest } = row;
  const info = asInfo(rest);
  return { ...info, apiKey: decryptSecret({ ciphertext, iv }, aiKeyAad(userId, info.provider), encryptionKey) };
}

/** Lưu khoá đã được nhà cung cấp chấp nhận; thay khoá cũ nếu có. */
export async function saveAiKey(
  tx: UserTransaction,
  input: { userId: string; provider: AiProviderValue; model: string; apiKey: string },
  encryptionKey: Buffer,
  now: Date = new Date(),
): Promise<void> {
  const apiKey = input.apiKey.trim();
  if (apiKey.length < 8) throw new Error("Khoá AI quá ngắn");
  const { ciphertext, iv } = encryptSecret(apiKey, aiKeyAad(input.userId, input.provider), encryptionKey);
  const set = {
    provider: input.provider,
    model: input.model,
    encryptedKey: ciphertext,
    keyIv: iv,
    keyLast4: apiKey.slice(-4),
    status: "active",
    lastCheckedAt: now,
    updatedAt: now,
  };
  await tx.insert(aiKeys).values({ userId: input.userId, ...set }).onConflictDoUpdate({ target: aiKeys.userId, set });
}

export async function updateAiKeyModel(tx: UserTransaction, userId: string, model: string): Promise<boolean> {
  const rows = await tx
    .update(aiKeys)
    .set({ model, status: "active", lastCheckedAt: new Date(), updatedAt: new Date() })
    .where(eq(aiKeys.userId, userId))
    .returning({ userId: aiKeys.userId });
  return rows.length > 0;
}

export async function setAiKeyStatus(tx: UserTransaction, userId: string, status: AiKeyStatusValue): Promise<void> {
  await tx.update(aiKeys).set({ status, lastCheckedAt: new Date(), updatedAt: new Date() }).where(eq(aiKeys.userId, userId));
}

export async function deleteAiKey(tx: UserTransaction, userId: string): Promise<boolean> {
  const rows = await tx.delete(aiKeys).where(eq(aiKeys.userId, userId)).returning({ userId: aiKeys.userId });
  return rows.length > 0;
}

export interface AiUsageRef {
  userId: string;
  /** Ngày lịch giờ Việt Nam. */
  day: string;
  kind: AiUsageKind;
}

const usageRow = (ref: AiUsageRef) => and(eq(aiUsage.userId, ref.userId), eq(aiUsage.day, ref.day), eq(aiUsage.kind, ref.kind));

/**
 * Tính một lượt trước khi gọi mô hình. Trả số lượt đã dùng sau lượt này, hoặc `null` khi đã hết (không tính thêm). Một
 * câu lệnh nguyên tử nên hai yêu cầu cùng lúc không vượt được giới hạn.
 */
export async function takeAiUsage(tx: UserTransaction, ref: AiUsageRef, limit: number): Promise<number | null> {
  if (limit <= 0) return null;
  const rows = await tx
    .insert(aiUsage)
    .values({ ...ref, count: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.userId, aiUsage.day, aiUsage.kind],
      set: { count: sql`${aiUsage.count} + 1`, updatedAt: new Date() },
      setWhere: lt(aiUsage.count, limit),
    })
    .returning({ count: aiUsage.count });
  return rows[0]?.count ?? null;
}

/** Trả lại một lượt khi nhà cung cấp lỗi nên người dùng không nhận được gì. */
export async function releaseAiUsage(tx: UserTransaction, ref: AiUsageRef): Promise<void> {
  await tx.update(aiUsage).set({ count: sql`greatest(${aiUsage.count} - 1, 0)`, updatedAt: new Date() }).where(usageRow(ref));
}

export async function readAiUsageCount(tx: UserTransaction, ref: AiUsageRef): Promise<number> {
  const [row] = await tx.select({ count: aiUsage.count }).from(aiUsage).where(usageRow(ref));
  return row?.count ?? 0;
}

export async function addAiTokens(tx: UserTransaction, ref: AiUsageRef, tokens: { inputTokens: number; outputTokens: number }): Promise<void> {
  await tx
    .update(aiUsage)
    .set({
      inputTokens: sql`${aiUsage.inputTokens} + ${tokens.inputTokens}`,
      outputTokens: sql`${aiUsage.outputTokens} + ${tokens.outputTokens}`,
    })
    .where(usageRow(ref));
}
