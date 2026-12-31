import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Post, Res } from "@nestjs/common";
import {
  AiChatRequestSchema,
  type AiChatRequest,
  type AiConversation,
  type AiConversationListResponse,
  type AiMessageListResponse,
} from "@kinetiq/contracts";
import type { Response } from "express";
import { CurrentSession, type AuthSession } from "../../auth/auth-decorators.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { ChatRejected, ChatStream, sendRejection } from "./chat-stream.js";
import { ChatService } from "./chat.service.js";

/** Trò chuyện của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. */
@Controller("me/ai")
export class ChatController {
  constructor(@Inject(ChatService) private readonly service: ChatService) {}

  /** Trả luồng `text/event-stream`; bị từ chối trước khi mở luồng thì trả JSON lỗi với mã `AI_*`. */
  @Post("chat")
  async chat(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(AiChatRequestSchema)) body: AiChatRequest,
    @Res() res: Response,
  ): Promise<void> {
    try {
      await this.service.chat(session, body, () => new ChatStream(res));
    } catch (error) {
      if (!(error instanceof ChatRejected)) throw error;
      sendRejection(res, error.code);
    }
  }

  @Post("chat/:messageId/stop")
  @HttpCode(HttpStatus.NO_CONTENT)
  stop(@CurrentSession() session: AuthSession, @Param("messageId") messageId: string): Promise<void> {
    return this.service.stop(session, messageId);
  }

  /** Mới dùng gần đây nhất trước. */
  @Get("conversations")
  async conversations(@CurrentSession() session: AuthSession): Promise<AiConversationListResponse> {
    return { conversations: await this.service.conversations(session) };
  }

  @Get("conversations/:id")
  conversation(@CurrentSession() session: AuthSession, @Param("id") id: string): Promise<AiConversation> {
    return this.service.conversation(session, id);
  }

  @Get("conversations/:id/messages")
  messages(@CurrentSession() session: AuthSession, @Param("id") id: string): Promise<AiMessageListResponse> {
    return this.service.messages(session, id);
  }

  @Delete("conversations/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentSession() session: AuthSession, @Param("id") id: string): Promise<void> {
    return this.service.remove(session, id);
  }
}
