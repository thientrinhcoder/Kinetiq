import { randomUUID } from "node:crypto";
import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import {
  SYNC_COOLDOWN_SEC,
  SyncRequestSchema,
  SyncRunSchema,
  type SyncRequest,
  type SyncRun,
} from "@kinetiq/contracts";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";

@Controller("sync")
export class SyncController {
  /**
   * Giả lập theo hợp đồng: chỉ trả lần đồng bộ ở trạng thái `queued`.
   * Hàng đợi job, `sync_runs` và giãn cách theo người dùng thuộc story đồng bộ sau.
   */
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  request(@Body(new ZodValidationPipe(SyncRequestSchema)) body: SyncRequest): SyncRun {
    const now = new Date();
    return SyncRunSchema.parse({
      runId: randomUUID(),
      source: body.source,
      status: "queued",
      requestedAt: now.toISOString(),
      finishedAt: null,
      errorMessage: null,
      cooldownRemainingSec: SYNC_COOLDOWN_SEC,
      nextAllowedAt: new Date(now.getTime() + SYNC_COOLDOWN_SEC * 1000).toISOString(),
    });
  }
}
