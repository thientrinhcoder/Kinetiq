import {
  AiConversationListResponseSchema,
  AiMessageListResponseSchema,
  AiSettingsSchema,
} from "@kinetiq/contracts";
import { defineEndpoint, type Schema } from "@/lib/api";

/** Lệnh dừng và xoá: chỉ cần biết đã nhận, thân trả về (nếu có) không được dùng. */
const IgnoredBodySchema: Schema<void> = { safeParse: () => ({ success: true, data: undefined }) };

/** Endpoint JSON của trợ lý. Luồng trả lời `POST /api/me/ai/chat` ở `chat-stream.ts`. */
export const assistantEndpoints = {
  settings: defineEndpoint({ method: "GET", path: "/api/me/ai/settings", response: AiSettingsSchema }),
  conversations: defineEndpoint({
    method: "GET",
    path: "/api/me/ai/conversations",
    response: AiConversationListResponseSchema,
  }),
  messages: (conversationId: string) =>
    defineEndpoint({
      method: "GET",
      path: `/api/me/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
      response: AiMessageListResponseSchema,
    }),
  deleteConversation: (conversationId: string) =>
    defineEndpoint({
      method: "DELETE",
      path: `/api/me/ai/conversations/${encodeURIComponent(conversationId)}`,
      response: IgnoredBodySchema,
    }),
  stop: (messageId: string) =>
    defineEndpoint({
      method: "POST",
      path: `/api/me/ai/chat/${encodeURIComponent(messageId)}/stop`,
      response: IgnoredBodySchema,
    }),
};
