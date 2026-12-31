import { Module } from "@nestjs/common";
import { UserContextService } from "../database/user-context.service.js";
import { loadEncryptionKeyForApi } from "../sources/encryption-key.js";
import { AI_ENCRYPTION_KEY } from "./ai-encryption-key.js";
import { AiMemoriesController } from "./ai-memories.controller.js";
import { AiMemoriesService } from "./ai-memories.service.js";
import { AiSettingsController } from "./ai-settings.controller.js";
import { AiSettingsService } from "./ai-settings.service.js";
import { ChatModule } from "./chat/chat.module.js";
import { ChatService } from "./chat/chat.service.js";

/** Trợ lý AI (`/api/me/ai/*`). Không giữ khoá hay sự đồng ý trong bộ nhớ: mỗi yêu cầu đọc lại từ DB. */
@Module({
  imports: [ChatModule],
  controllers: [AiSettingsController, AiMemoriesController],
  providers: [
    { provide: AI_ENCRYPTION_KEY, useFactory: () => loadEncryptionKeyForApi() },
    {
      provide: AiSettingsService,
      inject: [UserContextService, AI_ENCRYPTION_KEY, ChatService],
      useFactory: (userContext: UserContextService, encryptionKey: Buffer, chat: ChatService) => new AiSettingsService(userContext, encryptionKey, chat),
    },
    AiMemoriesService,
  ],
  exports: [AI_ENCRYPTION_KEY],
})
export class AiModule {}
