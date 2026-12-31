import { Module } from "@nestjs/common";
import { aiAdviceDeps } from "../../advice/advice.service.js";
import { AiAdviceController } from "./ai-advice.controller.js";
import { AI_ADVICE_DEPS, AiAdviceService } from "./ai-advice.service.js";

@Module({ controllers: [AiAdviceController], providers: [AiAdviceService, { provide: AI_ADVICE_DEPS, useFactory: aiAdviceDeps }] })
export class AiAdviceModule {}
