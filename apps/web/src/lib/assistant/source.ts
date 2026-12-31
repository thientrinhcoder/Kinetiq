import type {
  AiChatRequest,
  AiConversation,
  AiMessageListResponse,
  AiSettings,
} from "@kinetiq/contracts";
import { createApiClient, type ApiClient } from "@/lib/api";
import { DATA_SOURCE_KIND, type MockScenario } from "@/lib/data-source";
import { streamChat, type ChatStreamOptions } from "./chat-stream";
import { assistantEndpoints } from "./endpoints";
import { createMockAssistantSource } from "./mock-source";

/** Dữ liệu của màn Trợ lý. Lỗi là `ApiClientError`, riêng `streamChat` thêm các lỗi của `chat-stream.ts`. */
export interface AssistantSource {
  getSettings(): Promise<AiSettings>;
  /** Mới nhất trước. */
  getConversations(): Promise<AiConversation[]>;
  getMessages(conversationId: string, options?: { signal?: AbortSignal }): Promise<AiMessageListResponse>;
  deleteConversation(conversationId: string): Promise<void>;
  streamChat(request: AiChatRequest, options: ChatStreamOptions): Promise<void>;
  /** Cách duy nhất để dừng câu trả lời; đóng luồng không dừng gì ở máy chủ. */
  stopReply(messageId: string): Promise<void>;
}

export function createApiAssistantSource(client: ApiClient = createApiClient()): AssistantSource {
  return {
    getSettings: () => client.call(assistantEndpoints.settings),
    getConversations: async () => (await client.call(assistantEndpoints.conversations)).conversations,
    getMessages: (conversationId, { signal } = {}) =>
      client.call(assistantEndpoints.messages(conversationId), { signal }),
    deleteConversation: (conversationId) => client.call(assistantEndpoints.deleteConversation(conversationId)),
    streamChat: (request, options) => streamChat(request, options),
    stopReply: (messageId) => client.call(assistantEndpoints.stop(messageId)),
  };
}

export function getAssistantSource(scenario?: MockScenario): AssistantSource {
  return DATA_SOURCE_KIND === "mock" ? createMockAssistantSource(scenario) : createApiAssistantSource();
}
