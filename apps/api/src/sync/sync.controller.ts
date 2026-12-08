import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post } from "@nestjs/common";
import { SyncRequestSchema, type SyncRequest, type SyncRun, type SyncStatus } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { SyncService } from "./sync.service.js";

/** Nguồn mặc định của `GET /api/sync/status` (hiện chỉ có Garmin). */
const DEFAULT_SOURCE = "garmin" as const;

@Controller("sync")
export class SyncController {
  constructor(@Inject(SyncService) private readonly sync: SyncService) {}

  /**
   * "Đồng bộ ngay": 202 với lần chạy `queued`; trong 5 phút sau lần bấm trước thì 429
   * `SyncCooldownError` kèm header `Retry-After`; chưa kết nối Garmin thì 409.
   */
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  request(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(SyncRequestSchema)) body: SyncRequest,
  ): Promise<SyncRun> {
    return this.sync.requestManual(session, body.source);
  }

  /** Trạng thái đồng bộ của người đang đăng nhập; giao diện hỏi lại tới khi lần chạy kết thúc. */
  @Get("status")
  status(@CurrentSession() session: AuthSession): Promise<SyncStatus> {
    return this.sync.status(session, DEFAULT_SOURCE);
  }

  /** Một lần chạy của chính mình; của người khác hoặc không tồn tại thì 404. Khai báo sau `status`. */
  @Get(":runId")
  run(@CurrentSession() session: AuthSession, @Param("runId") runId: string): Promise<SyncRun> {
    return this.sync.getRun(session, runId);
  }
}
