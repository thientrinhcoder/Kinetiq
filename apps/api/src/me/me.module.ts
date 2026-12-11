import { Module } from "@nestjs/common";
import { PasswordService } from "../auth/password.service.js";
import { MeController } from "./me.controller.js";
import { ProfileController } from "./profile.controller.js";
import { RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";
import { ProfileService } from "./profile.service.js";

@Module({ controllers: [MeController, ProfileController], providers: [PasswordService, ProfileService, RecomputeScoresQueueService] })
export class MeModule {}
