import { HttpStatus } from "@nestjs/common";
import {
  AI_PROVIDER_OPTIONS,
  AiProviderError,
  aiProviderOption,
  createAiClient,
  readDefaultAiCredentials,
  type AiCredentials,
} from "@kinetiq/agent";
import {
  AI_CONSENT_VERSION,
  AiCoachProfileSchema,
  AiSettingsSchema,
  type AiCoachProfile,
  type AiSettings,
  type PatchAiKeyRequest,
  type PutAiConsentRequest,
  type PutAiKeyRequest,
} from "@kinetiq/contracts";
import {
  deleteAiKey,
  effectiveAiConsent,
  readAiKey,
  readAiKeyInfo,
  readAiSettings,
  recommendations,
  saveAiCoachProfile,
  saveAiConsent,
  saveAiKey,
  setAiKeyStatus,
  updateAiKeyModel,
  type UserTransaction,
} from "@kinetiq/db";
import { and, eq, sql } from "drizzle-orm";
import { ApiException } from "../common/api-exception.js";
import type { UserContextService, UserContextSession } from "../database/user-context.service.js";
import { aiProviderException } from "./ai-provider-exception.js";
import { readAiQuota } from "./ai-quota.js";

/**
 * Cài đặt trợ lý của chính người gọi: khoá riêng, sự đồng ý, cách xưng hô. Khoá bản rõ chỉ ở trong bộ nhớ của một yêu
 * cầu: không log, không trả về, không nằm trong lỗi. Không gọi hãng AI khi đang giữ giao dịch DB.
 */
export class AiSettingsService {
  constructor(
    private readonly userContext: UserContextService,
    private readonly encryptionKey: Buffer,
    /** Câu trả lời đang viết bằng quyền hay khoá cũ phải dừng ngay khi người dùng đổi. */
    private readonly answers: { abortRunning(userId: string): void },
  ) {}

  get(session: UserContextSession): Promise<AiSettings> {
    return this.userContext.run(session, (tx) => readSettings(tx, session.user.id));
  }

  /** Hãng nhận khoá và mô hình thì mới lưu; hỏng thì khoá cũ còn nguyên. */
  async putKey(session: UserContextSession, body: PutAiKeyRequest): Promise<AiSettings> {
    const { provider, apiKey } = body;
    const model = body.model ?? aiProviderOption(provider).defaultModel;
    const code = await checkKey({ provider, model, apiKey, source: "own" });
    if (code !== null) throw aiProviderException(code, provider);
    const userId = session.user.id;
    const settings = await this.userContext.run(session, async (tx) => {
      await saveAiKey(tx, { userId, provider, model, apiKey }, this.encryptionKey);
      return readSettings(tx, userId);
    });
    this.answers.abortRunning(userId);
    return settings;
  }

  /** Đổi mô hình của khoá đã lưu. Hãng báo khoá hỏng hay hết tiền thì ghi trạng thái đó; mô hình cũ được giữ. */
  async patchKey(session: UserContextSession, { model }: PatchAiKeyRequest): Promise<AiSettings> {
    const userId = session.user.id;
    const stored = await this.userContext.run(session, (tx) => this.readOwnKey(tx, userId));
    const code = await checkKey({ provider: stored.provider, model, apiKey: stored.apiKey, source: "own" });
    const settings = await this.userContext.run(session, async (tx) => {
      // Khoá có thể vừa bị thay hay xoá trong lúc hỏi hãng: kết quả kiểm không còn nói về khoá đang lưu.
      const current = await this.readOwnKey(tx, userId);
      if (current.provider !== stored.provider || current.apiKey !== stored.apiKey) {
        throw new ApiException(HttpStatus.CONFLICT, "CONFLICT", "Khoá AI vừa được thay đổi. Hãy tải lại rồi thử lại.");
      }
      if (code === null) await updateAiKeyModel(tx, userId, model);
      else if (code === "AI_KEY_INVALID") await setAiKeyStatus(tx, userId, "invalid");
      else if (code === "AI_KEY_NO_CREDIT") await setAiKeyStatus(tx, userId, "no_credit");
      return readSettings(tx, userId);
    });
    if (code === null || code === "AI_KEY_INVALID") this.answers.abortRunning(userId);
    // Ném sau khi giao dịch đã ghi trạng thái khoá.
    if (code !== null) throw aiProviderException(code, stored.provider);
    return settings;
  }

  /** Chưa có khoá thì không đổi gì, vẫn trả cài đặt hiện tại. */
  async removeKey(session: UserContextSession): Promise<AiSettings> {
    const userId = session.user.id;
    const settings = await this.userContext.run(session, async (tx) => {
      await deleteAiKey(tx, userId);
      return readSettings(tx, userId);
    });
    this.answers.abortRunning(userId);
    return settings;
  }

  /**
   * Rút đồng ý thì xoá mọi nhận định AI đã lưu trong cùng giao dịch; chỉ tắt lịch sử thì xoá nhận định viết từ lịch sử. Bản
   * luật được dựng lại ở lần đọc sau. Câu trả lời đang viết dừng ngay khi quyền bị thu hẹp.
   */
  async putConsent(session: UserContextSession, consent: PutAiConsentRequest): Promise<AiSettings> {
    const userId = session.user.id;
    const settings = await this.userContext.run(session, async (tx) => {
      await saveAiConsent(tx, userId, consent);
      if (!consent.processing || !consent.history) {
        const written = and(eq(recommendations.userId, userId), eq(recommendations.source, "llm"));
        const fromHistory = sql`coalesce((${recommendations.payload} -> 'insight' ->> 'historyAllowed')::boolean, (${recommendations.payload} -> 'insight' ->> 'historyDays')::int > 0)`;
        await tx.delete(recommendations).where(consent.processing ? and(written, fromHistory) : written);
      }
      return readSettings(tx, userId);
    });
    if (!consent.processing || !consent.history) this.answers.abortRunning(userId);
    return settings;
  }

  getProfile(session: UserContextSession): Promise<AiCoachProfile> {
    return this.userContext.run(session, (tx) => readProfile(tx, session.user.id));
  }

  putProfile(session: UserContextSession, profile: AiCoachProfile): Promise<AiCoachProfile> {
    return this.userContext.run(session, async (tx) => {
      await saveAiCoachProfile(tx, session.user.id, profile);
      return readProfile(tx, session.user.id);
    });
  }

  private async readOwnKey(tx: UserTransaction, userId: string) {
    const info = await readAiKeyInfo(tx, userId);
    if (info === null) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Bạn chưa lưu khoá AI nào.");
    const key = await readAiKey(tx, userId, this.encryptionKey).catch(() => null);
    if (key === null) {
      throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "AI_KEY_INVALID", "Không đọc được khoá đã lưu. Hãy nhập lại khoá.");
    }
    return key;
  }
}

/** `null` khi hãng nhận khoá và mô hình; không thì mã lỗi, bỏ mọi chi tiết khác của lỗi. */
async function checkKey(credentials: AiCredentials): Promise<AiProviderError["code"] | null> {
  try {
    await createAiClient(credentials).verify();
    return null;
  } catch (error: unknown) {
    if (error instanceof AiProviderError) return error.code;
    throw error;
  }
}

async function readProfile(tx: UserTransaction, userId: string): Promise<AiCoachProfile> {
  const { goal, addressForm } = await readAiSettings(tx, userId);
  return AiCoachProfileSchema.parse({ goal, addressForm });
}

async function readSettings(tx: UserTransaction, userId: string): Promise<AiSettings> {
  const row = await readAiSettings(tx, userId);
  const own = await readAiKeyInfo(tx, userId);
  const fallback = readDefaultAiCredentials();
  const active = own ?? fallback;
  return AiSettingsSchema.parse({
    keySource: own ? "own" : fallback ? "default" : "none",
    provider: active?.provider ?? null,
    model: active?.model ?? null,
    ownKey: own && { ...own, lastCheckedAt: own.lastCheckedAt.toISOString() },
    defaultAvailable: fallback !== null,
    providers: AI_PROVIDER_OPTIONS,
    consent: {
      // Đồng ý với thông báo cũ thì hết hiệu lực, nhưng phiên bản và giờ đã lưu vẫn trả đúng để app biết thông báo đã đổi.
      ...effectiveAiConsent(row, AI_CONSENT_VERSION),
      version: row.consentVersion ?? AI_CONSENT_VERSION,
      acceptedAt: row.consentAt?.toISOString() ?? null,
    },
    chatQuota: await readAiQuota(tx, { userId, kind: "chat", source: own ? "own" : "default" }),
  });
}
