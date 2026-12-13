import { Module } from "@nestjs/common";
import { TrainingStatusController } from "./training-status.controller.js";
import { TrainingStatusService } from "./training-status.service.js";

@Module({ controllers: [TrainingStatusController], providers: [TrainingStatusService] })
export class TrainingStatusModule {}
