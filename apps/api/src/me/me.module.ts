import { Module } from "@nestjs/common";
import Anthropic from "@anthropic-ai/sdk";
import { PasswordService } from "../auth/password.service.js";
import { LAB_EXTRACT_CONFIG, readLabExtractConfig, type LabExtractConfig } from "./lab-extract.config.js";
import { BodyMeasurementsController } from "./body-measurements.controller.js";
import { BodyMeasurementsService } from "./body-measurements.service.js";
import { HabitImpactsController } from "./habit-impacts.controller.js";
import { HabitImpactsService } from "./habit-impacts.service.js";
import { JournalDaysController } from "./journal-days.controller.js";
import { JournalDaysService } from "./journal-days.service.js";
import { JournalItemsController } from "./journal-items.controller.js";
import { JournalItemsService } from "./journal-items.service.js";
import { LabExtractController } from "./lab-extract.controller.js";
import {
  LAB_EXTRACT_CLAUDE_CLIENT,
  LAB_EXTRACT_TIMEOUT_MS,
  LabExtractClaudeReader,
} from "./lab-extract-claude.reader.js";
import { LabExtractUploadInterceptor } from "./lab-extract-upload.interceptor.js";
import { LabExtractUsageService } from "./lab-extract-usage.service.js";
import { LabExtractService } from "./lab-extract.service.js";
import { LabResultsController } from "./lab-results.controller.js";
import { LabResultsService } from "./lab-results.service.js";
import { MeController } from "./me.controller.js";
import { ProfileController } from "./profile.controller.js";
import { RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";
import { ProfileService } from "./profile.service.js";
import { WeeklySummariesController } from "./weekly-summaries.controller.js";
import { WeeklySummariesService } from "./weekly-summaries.service.js";
import { AgentProfileController } from "./agent-profile.controller.js";
import { AgentProfileService } from "./agent-profile.service.js";

@Module({
  controllers: [
    MeController,
    ProfileController,
    LabResultsController,
    LabExtractController,
    BodyMeasurementsController,
    JournalItemsController,
    JournalDaysController,
    HabitImpactsController,
    WeeklySummariesController,
    AgentProfileController,
  ],
  providers: [
    PasswordService,
    ProfileService,
    LabResultsService,
    BodyMeasurementsService,
    JournalItemsService,
    JournalDaysService,
    HabitImpactsService,
    WeeklySummariesService,
    AgentProfileService,
    RecomputeScoresQueueService,
    { provide: LAB_EXTRACT_CONFIG, useFactory: () => readLabExtractConfig() },
    {
      // Không có khoá thì không dựng client: tính năng tắt nhưng API vẫn khởi động. Không retry để lượt
      // không bị gọi hai lần trong giới hạn 30 giây.
      provide: LAB_EXTRACT_CLAUDE_CLIENT,
      inject: [LAB_EXTRACT_CONFIG],
      useFactory: (config: LabExtractConfig) =>
        config.apiKey ? new Anthropic({ apiKey: config.apiKey, maxRetries: 0, timeout: LAB_EXTRACT_TIMEOUT_MS }) : null,
    },
    LabExtractClaudeReader,
    LabExtractUsageService,
    LabExtractService,
    LabExtractUploadInterceptor,
  ],
})
export class MeModule {}
