import { Inject, Injectable } from "@nestjs/common";
import type { ChatTool } from "@kinetiq/agent";
import { UserContextService } from "../../database/user-context.service.js";
import { HabitImpactsService } from "../../me/habit-impacts.service.js";
import { JournalDaysService } from "../../me/journal-days.service.js";
import { JournalItemsService } from "../../me/journal-items.service.js";
import { MetricsService } from "../../metrics/metrics.service.js";
import { TodayService } from "../../today/today.service.js";
import { buildHistoryTool } from "./chat-history-tool.js";
import { buildReadTools, type ReadToolServices } from "./chat-read-tools.js";
import type { ChatToolContext } from "./chat-tool.js";
import { buildWriteTools } from "./chat-write-tools.js";

/** Bộ công cụ của một lượt trả lời, gắn cứng với phiên của người hỏi. Không có công cụ kết quả xét nghiệm. */
@Injectable()
export class ChatToolsService {
  private readonly services: ReadToolServices;

  constructor(
    @Inject(UserContextService) userContext: UserContextService,
    @Inject(MetricsService) metrics: MetricsService,
    @Inject(TodayService) today: TodayService,
    @Inject(JournalDaysService) journalDays: JournalDaysService,
    @Inject(JournalItemsService) journalItems: JournalItemsService,
    @Inject(HabitImpactsService) habitImpacts: HabitImpactsService,
  ) {
    this.services = { userContext, metrics, today, journalDays, journalItems, habitImpacts };
  }

  build(ctx: ChatToolContext): ChatTool[] {
    return [...buildReadTools(this.services, ctx), buildHistoryTool(this.services.userContext, ctx), ...buildWriteTools(this.services, ctx)];
  }
}
