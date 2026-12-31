import { z } from "zod";
import { AdviceFigureSchema, AdviceWindowSchema } from "./advice.js";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";

// Trợ lý AI (`/api/me/ai/*`): nhà cung cấp mô hình và khoá riêng của người dùng, sự đồng ý gửi dữ liệu, hồ sơ xưng hô,
// ghi nhớ, hội thoại và luồng trả lời. Khoá API không bao giờ có trong phản hồi: chỉ bốn ký tự cuối.

export const AI_LIMITS = {
  /** Độ dài một câu hỏi (ký tự). */
  questionMax: 2000,
  goalMax: 200,
  memoryMax: 200,
  memoriesMax: 50,
  apiKeyMin: 16,
  apiKeyMax: 400,
  modelMax: 120,
} as const;

/** Postgres không lưu được NUL, và ký tự điều khiển không có nghĩa trong chữ gõ tay; xuống dòng và tab thì được. */
export const hasNoControlCharacters = (text: string): boolean => !/[^\P{Cc}\n\r\t]/u.test(text);
const CONTROL_CHARACTER_MESSAGE = "Nội dung có ký tự không hợp lệ.";

/** `openrouter` là cổng tới mọi mô hình khác (DeepSeek, Llama, Qwen…). Không nhận URL tự nhập để tránh SSRF. */
export const AI_PROVIDERS = ["anthropic", "openai", "google", "openrouter"] as const;
export const AiProviderSchema = z.enum(AI_PROVIDERS).meta({ id: "AiProvider" });
export type AiProvider = z.infer<typeof AiProviderSchema>;

/** Mã mô hình: chữ, số và `. _ : / -`, ví dụ `deepseek/deepseek-chat`. */
export const AiModelIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(AI_LIMITS.modelMax)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, "Mã mô hình không hợp lệ");

/** `own`: khoá của người dùng; `default`: khoá của máy chủ; `none`: không có khoá nào, dùng bản luật. */
export const AI_KEY_SOURCES = ["own", "default", "none"] as const;
export const AiKeySourceSchema = z.enum(AI_KEY_SOURCES).meta({ id: "AiKeySource" });
export type AiKeySource = z.infer<typeof AiKeySourceSchema>;

/** `active`: dùng được; `invalid`: nhà cung cấp từ chối khoá; `no_credit`: hết tiền hay hết hạn mức. */
export const AI_KEY_STATUSES = ["active", "invalid", "no_credit"] as const;
export const AiKeyStatusSchema = z.enum(AI_KEY_STATUSES).meta({ id: "AiKeyStatus" });
export type AiKeyStatus = z.infer<typeof AiKeyStatusSchema>;

export const AiProviderOptionSchema = z
  .object({
    id: AiProviderSchema,
    label: z.string().min(1),
    defaultModel: z.string().min(1),
    /** Gợi ý để chọn nhanh; người dùng được nhập mã khác. */
    models: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) }).strict()).min(1),
    /** Trang tạo khoá của nhà cung cấp. */
    keyUrl: z.url(),
  })
  .strict()
  .meta({ id: "AiProviderOption" });
export type AiProviderOption = z.infer<typeof AiProviderOptionSchema>;

/**
 * Phiên bản lời thông báo dữ liệu gửi tới nhà cung cấp AI. Đổi nội dung thông báo thì tăng: đồng ý cũ hết hiệu lực và
 * app hỏi lại.
 */
export const AI_CONSENT_VERSION = "2026-12-31";

export const AiConsentSchema = z
  .object({
    /** Cho gửi dữ liệu của hôm nay và hồ sơ tới nhà cung cấp AI. Tắt thì app chỉ dùng bản luật. */
    processing: z.boolean(),
    /** Cho đọc thêm lịch sử (tuần, tháng, năm). Chỉ bật được khi `processing` bật. */
    history: z.boolean(),
    version: z.string().min(1),
    acceptedAt: IsoDateTimeSchema.nullable(),
  })
  .strict()
  .meta({ id: "AiConsent" });
export type AiConsent = z.infer<typeof AiConsentSchema>;

/** `PUT /api/me/ai/consent`. `version` phải là bản người dùng vừa đọc. */
export const PutAiConsentRequestSchema = z
  .object({ processing: z.boolean(), history: z.boolean(), version: z.literal(AI_CONSENT_VERSION) })
  .strict()
  .refine((c) => c.processing || !c.history, {
    message: "Cần cho phép dùng AI trước khi cho đọc lịch sử",
    path: ["history"],
  })
  .meta({ id: "PutAiConsentRequest" });
export type PutAiConsentRequest = z.infer<typeof PutAiConsentRequestSchema>;

/** Lượt dùng trong ngày giờ Việt Nam. */
export const AiQuotaSchema = z
  .object({
    limit: z.number().int().positive(),
    used: z.number().int().nonnegative(),
    remaining: z.number().int().nonnegative(),
    resetsAt: IsoDateTimeSchema,
  })
  .strict()
  .meta({ id: "AiQuota" });
export type AiQuota = z.infer<typeof AiQuotaSchema>;

/** `GET /api/me/ai/settings`; cũng là phản hồi của mọi lệnh ghi khoá và đồng ý. */
export const AiSettingsSchema = z
  .object({
    keySource: AiKeySourceSchema,
    /** Nhà cung cấp và mô hình đang dùng; null khi `keySource = 'none'`. */
    provider: AiProviderSchema.nullable(),
    model: z.string().nullable(),
    ownKey: z
      .object({
        provider: AiProviderSchema,
        model: z.string().min(1),
        last4: z.string().length(4),
        status: AiKeyStatusSchema,
        lastCheckedAt: IsoDateTimeSchema,
      })
      .strict()
      .nullable(),
    /** Máy chủ có khoá mặc định hay không. */
    defaultAvailable: z.boolean(),
    providers: z.array(AiProviderOptionSchema),
    consent: AiConsentSchema,
    chatQuota: AiQuotaSchema,
  })
  .strict()
  .meta({ id: "AiSettings" });
export type AiSettings = z.infer<typeof AiSettingsSchema>;

const apiKey = z
  .string()
  .trim()
  .min(AI_LIMITS.apiKeyMin)
  .max(AI_LIMITS.apiKeyMax)
  .regex(/^[\x21-\x7e]+$/, "Khoá API không được có khoảng trắng hay dấu tiếng Việt");

/** `PUT /api/me/ai/key`: kiểm khoá với nhà cung cấp rồi mới lưu. `model` bỏ trống thì dùng mặc định của nhà cung cấp. */
export const PutAiKeyRequestSchema = z
  .object({
    provider: AiProviderSchema,
    apiKey,
    model: AiModelIdSchema.optional(),
    /**
     * Bắt buộc với `google`: bậc miễn phí của Gemini dùng dữ liệu gửi lên để huấn luyện và không cách nào nhận ra bậc
     * từ khoá, nên người dùng phải tự xác nhận dự án đã bật thanh toán.
     */
    paidTierConfirmed: z.literal(true).optional(),
  })
  .strict()
  .refine((r) => r.provider !== "google" || r.paidTierConfirmed === true, {
    message: "Cần xác nhận khoá Gemini thuộc dự án đã bật thanh toán",
    path: ["paidTierConfirmed"],
  })
  .meta({ id: "PutAiKeyRequest" });
export type PutAiKeyRequest = z.infer<typeof PutAiKeyRequestSchema>;

/** `PATCH /api/me/ai/key`: đổi mô hình mà không nhập lại khoá. */
export const PatchAiKeyRequestSchema = z.object({ model: AiModelIdSchema }).strict().meta({ id: "PatchAiKeyRequest" });
export type PatchAiKeyRequest = z.infer<typeof PatchAiKeyRequestSchema>;

/** Cách trợ lý gọi người dùng. */
export const AI_ADDRESS_FORMS = ["ban", "anh", "chi", "em", "co", "chu", "bac"] as const;
export const AiAddressFormSchema = z.enum(AI_ADDRESS_FORMS).meta({ id: "AiAddressForm" });
export type AiAddressForm = z.infer<typeof AiAddressFormSchema>;

/** `GET`/`PUT /api/me/ai/profile`. Thuốc, bệnh nền, chấn thương, thai kỳ nằm ở `/api/me/agent-profile`. */
export const AiCoachProfileSchema = z
  .object({
    goal: z.string().trim().min(1).max(AI_LIMITS.goalMax).refine(hasNoControlCharacters, CONTROL_CHARACTER_MESSAGE).nullable(),
    addressForm: AiAddressFormSchema,
  })
  .strict()
  .meta({ id: "AiCoachProfile" });
export type AiCoachProfile = z.infer<typeof AiCoachProfileSchema>;
export const DEFAULT_AI_COACH_PROFILE: AiCoachProfile = { goal: null, addressForm: "ban" };

export const AiMemorySchema = z
  .object({ id: z.uuid(), content: z.string().min(1).max(AI_LIMITS.memoryMax).refine(hasNoControlCharacters, CONTROL_CHARACTER_MESSAGE), createdAt: IsoDateTimeSchema })
  .strict()
  .meta({ id: "AiMemory" });
export type AiMemory = z.infer<typeof AiMemorySchema>;
export const AiMemoryListResponseSchema = z
  .object({ memories: z.array(AiMemorySchema) })
  .strict()
  .meta({ id: "AiMemoryListResponse" });
export type AiMemoryListResponse = z.infer<typeof AiMemoryListResponseSchema>;

export const AiConversationSchema = z
  .object({
    id: z.uuid(),
    title: z.string().min(1),
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
  })
  .strict()
  .meta({ id: "AiConversation" });
export type AiConversation = z.infer<typeof AiConversationSchema>;
export const AiConversationListResponseSchema = z
  .object({ conversations: z.array(AiConversationSchema) })
  .strict()
  .meta({ id: "AiConversationListResponse" });
export type AiConversationListResponse = z.infer<typeof AiConversationListResponseSchema>;

/** Lý do một lượt trả lời hỏng; web chọn câu và nút theo mã này. */
export const AI_CHAT_ERROR_CODES = [
  "AI_CONSENT_REQUIRED",
  "AI_NOT_CONFIGURED",
  "AI_QUOTA_EXCEEDED",
  "AI_BUSY",
  "AI_KEY_INVALID",
  "AI_KEY_NO_CREDIT",
  "AI_MODEL_NOT_FOUND",
  "AI_RATE_LIMITED",
  "AI_REFUSED",
  "AI_UNAVAILABLE",
] as const;
export const AiChatErrorCodeSchema = z.enum(AI_CHAT_ERROR_CODES).meta({ id: "AiChatErrorCode" });
export type AiChatErrorCode = z.infer<typeof AiChatErrorCodeSchema>;

/** Thẻ số liệu dẫn chứng: dựng từ kết quả công cụ, không phải từ chữ của mô hình. */
export const AiEvidenceSchema = z
  .object({
    title: z.string().min(1),
    figures: z.array(AdviceFigureSchema).min(1).max(8),
    /** Đường dẫn màn chi tiết trong app, ví dụ `/chi-so/giac-ngu?ngay=2026-12-15`. */
    href: z.string().regex(/^\/(?!\/)/).nullable(),
  })
  .strict()
  .meta({ id: "AiEvidence" });
export type AiEvidence = z.infer<typeof AiEvidenceSchema>;

/** `streaming`: máy chủ đang viết; app mở lại giữa chừng thì hỏi lại tới khi đổi trạng thái. */
export const AI_MESSAGE_STATUSES = ["streaming", "complete", "stopped", "failed"] as const;
export const AiMessageStatusSchema = z.enum(AI_MESSAGE_STATUSES).meta({ id: "AiMessageStatus" });
export type AiMessageStatus = z.infer<typeof AiMessageStatusSchema>;

export const AiMessageSchema = z
  .object({
    id: z.uuid(),
    role: z.enum(["user", "assistant"]),
    status: AiMessageStatusSchema,
    content: z.string(),
    evidence: z.array(AiEvidenceSchema),
    errorCode: AiChatErrorCodeSchema.nullable(),
    /** Câu trả lời theo kịch bản khẩn cấp, không gọi mô hình. */
    emergency: z.boolean(),
    /** Mã app đặt khi gửi câu hỏi, để gửi lại đúng câu đó từ máy khác; null với câu trả lời. */
    clientMessageId: z.uuid().nullable().optional(),
    createdAt: IsoDateTimeSchema,
  })
  .strict()
  .meta({ id: "AiMessage" });
export type AiMessage = z.infer<typeof AiMessageSchema>;

/** `GET /api/me/ai/conversations/:id/messages`: cũ trước, mới sau. */
export const AiMessageListResponseSchema = z
  .object({ conversation: AiConversationSchema, messages: z.array(AiMessageSchema) })
  .strict()
  .meta({ id: "AiMessageListResponse" });
export type AiMessageListResponse = z.infer<typeof AiMessageListResponseSchema>;

/**
 * `POST /api/me/ai/chat` (trả `text/event-stream`). `clientMessageId` chống gửi trùng: gửi lại cùng mã sau lỗi thì dùng
 * lại câu hỏi đã lưu, không thêm dòng.
 */
export const AiChatRequestSchema = z
  .object({
    conversationId: z.uuid().nullable(),
    clientMessageId: z.uuid(),
    text: z.string().trim().min(1).max(AI_LIMITS.questionMax).refine(hasNoControlCharacters, CONTROL_CHARACTER_MESSAGE),
  })
  .strict()
  .meta({ id: "AiChatRequest" });
export type AiChatRequest = z.infer<typeof AiChatRequestSchema>;

/** Một sự kiện SSE: `event: <type>`, `data: <JSON của đối tượng này>`. Luồng luôn kết thúc bằng `done` hoặc `error`. */
export const AiChatEventSchema = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("start"), conversationId: z.uuid(), userMessageId: z.uuid(), messageId: z.uuid() }).strict(),
    z.object({ type: z.literal("tool"), label: z.string().min(1) }).strict(),
    z.object({ type: z.literal("delta"), text: z.string() }).strict(),
    z.object({ type: z.literal("done"), message: AiMessageSchema, quota: AiQuotaSchema }).strict(),
    z.object({ type: z.literal("error"), code: AiChatErrorCodeSchema, message: z.string().min(1) }).strict(),
  ])
  .meta({ id: "AiChatEvent" });
export type AiChatEvent = z.infer<typeof AiChatEventSchema>;

/**
 * `POST /api/me/ai/advice`: AI viết nhận định, buổi tập và lưu ý an toàn cho khung hiện tại; trả `DayAdvice`. `date` và `window` phải
 * đúng bằng `advice.date`, `advice.window` của khung hiện tại (trước 07:00 là `evening` của hôm qua), khác thì 400. Chưa
 * đồng ý, chưa có khoá, hết lượt hay hãng lỗi vẫn trả 200 với bản luật, lý do ở `aiStatus`.
 */
export const AiAdviceRequestSchema = z
  .object({
    date: LocalDateSchema,
    window: AdviceWindowSchema,
    /**
     * `true` khi người dùng bấm "Viết lại": luôn gọi mô hình và tính một lượt nhận định. Hỏng thì trả lại nhận định cũ còn
     * dùng được, với `aiStatus` là `quota` hoặc `error`. Vắng hoặc `false`: có bản còn khớp số thì trả ngay, không tốn lượt.
     */
    force: z.boolean().optional(),
  })
  .strict()
  .meta({ id: "AiAdviceRequest" });
export type AiAdviceRequest = z.infer<typeof AiAdviceRequestSchema>;

/** Dòng miễn trừ dùng chung mọi nơi có chữ AI. */
export const AI_DISCLAIMER = "Trợ lý AI có thể sai và không thay thế bác sĩ.";
