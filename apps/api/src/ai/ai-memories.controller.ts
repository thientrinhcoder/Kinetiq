import { Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param } from "@nestjs/common";
import type { AiMemoryListResponse } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { AiMemoriesService } from "./ai-memories.service.js";

@Controller("me/ai/memories")
export class AiMemoriesController {
  constructor(@Inject(AiMemoriesService) private readonly memories: AiMemoriesService) {}

  @Get()
  async list(@CurrentSession() session: AuthSession): Promise<AiMemoryListResponse> {
    return { memories: await this.memories.list(session) };
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentSession() session: AuthSession, @Param("id") id: string): Promise<void> {
    return this.memories.remove(session, id);
  }
}
