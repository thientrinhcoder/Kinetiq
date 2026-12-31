import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import { AiAdviceRequestSchema, type AiAdviceRequest, type DayAdvice } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../../auth/auth-decorators.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { AiAdviceService } from "./ai-advice.service.js";

@Controller("me/ai/advice")
export class AiAdviceController {
  constructor(@Inject(AiAdviceService) private readonly advice: AiAdviceService) {}

  /** Luôn 200 với lời khuyên dùng được; vì sao chưa có bản AI nằm ở `aiStatus`. */
  @Post()
  @HttpCode(HttpStatus.OK)
  write(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(AiAdviceRequestSchema)) body: AiAdviceRequest,
  ): Promise<DayAdvice> {
    return this.advice.write(session, body);
  }
}
