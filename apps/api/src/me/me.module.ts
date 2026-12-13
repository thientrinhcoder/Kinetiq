import { Module } from "@nestjs/common";
import { PasswordService } from "../auth/password.service.js";
import { LabResultsController } from "./lab-results.controller.js";
import { LabResultsService } from "./lab-results.service.js";
import { MeController } from "./me.controller.js";
import { ProfileController } from "./profile.controller.js";
import { RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";
import { ProfileService } from "./profile.service.js";

@Module({
  controllers: [MeController, ProfileController, LabResultsController],
  providers: [PasswordService, ProfileService, LabResultsService, RecomputeScoresQueueService],
})
export class MeModule {}
