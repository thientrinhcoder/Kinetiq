import { Module } from "@nestjs/common";
import { AgentProfileService } from "../../me/agent-profile.service.js";
import { HabitImpactsService } from "../../me/habit-impacts.service.js";
import { JournalDaysService } from "../../me/journal-days.service.js";
import { JournalItemsService } from "../../me/journal-items.service.js";
import { RecomputeScoresQueueService } from "../../me/recompute-scores-queue.service.js";
import { MetricsService } from "../../metrics/metrics.service.js";
import { loadEncryptionKeyForApi } from "../../sources/encryption-key.js";
import { TodayService } from "../../today/today.service.js";
import { AI_ENCRYPTION_KEY } from "../ai-encryption-key.js";
import { ChatToolsService } from "./chat-tools.service.js";
import { ChatController } from "./chat.controller.js";
import { ChatClientFactory, ChatService } from "./chat.service.js";

/** Trợ lý trò chuyện. Các service màn hình không giữ trạng thái nên module này dựng bản riêng của mình. */
@Module({
  controllers: [ChatController],
  providers: [
    ChatService,
    ChatToolsService,
    ChatClientFactory,
    { provide: AI_ENCRYPTION_KEY, useFactory: () => loadEncryptionKeyForApi() },
    AgentProfileService,
    MetricsService,
    TodayService,
    JournalDaysService,
    JournalItemsService,
    HabitImpactsService,
    RecomputeScoresQueueService,
  ],
  exports: [ChatService],
})
export class ChatModule {}
