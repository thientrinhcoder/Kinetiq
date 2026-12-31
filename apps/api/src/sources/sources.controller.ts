import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Post, Put } from "@nestjs/common";
import {
  GarminConnectRequestSchema,
  HistoryLoadRequestSchema,
  type ConnectionCheckResult,
  type GarminConnectRequest,
  type GarminHistory,
  type HistoryLoadRequest,
  type SourceConnection,
} from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ApiException } from "../common/api-exception.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { GarminHistoryService } from "./garmin-history.service.js";
import { SourceConnectionService } from "./source-connection.service.js";

const GARMIN = "garmin";

export const NOT_CONNECTED_MESSAGE = "Bạn chưa kết nối Garmin.";

/** Kết nối Garmin của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. */
@Controller("sources/garmin")
export class SourcesController {
  constructor(
    @Inject(SourceConnectionService) private readonly connections: SourceConnectionService,
    @Inject(GarminHistoryService) private readonly history: GarminHistoryService,
  ) {}

  @Get()
  get(@CurrentSession() session: AuthSession): Promise<SourceConnection> {
    return this.connections.get(session.user, GARMIN);
  }

  /** Dán key mới (thay key cũ), lưu mã hoá rồi kiểm tra ngay. Key sai vẫn là 200 với `ok: false`. */
  @Put()
  @HttpCode(HttpStatus.OK)
  connect(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(GarminConnectRequestSchema)) body: GarminConnectRequest,
  ): Promise<ConnectionCheckResult> {
    return this.connections.connect(session.user, GARMIN, body.apiKey);
  }

  @Post("check")
  @HttpCode(HttpStatus.OK)
  async check(@CurrentSession() session: AuthSession): Promise<ConnectionCheckResult> {
    const result = await this.connections.check(session.user, GARMIN);
    if (!result) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", NOT_CONNECTED_MESSAGE);
    return result;
  }

  /**
   * Ngắt kết nối: chỉ xoá dòng `source_connections` (key), nên đồng bộ dừng; dữ liệu đã đồng bộ
   * (`raw_payloads`, bảng chuẩn hoá, `sync_runs`) giữ nguyên. Chưa kết nối cũng trả 204.
   */
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async disconnect(@CurrentSession() session: AuthSession): Promise<void> {
    await this.connections.disconnect(session.user, GARMIN);
  }

  /** Ngày cũ nhất đã nạp, các lựa chọn nạp thêm và tiến độ của lần nạp gần nhất. */
  @Get("history")
  getHistory(@CurrentSession() session: AuthSession): Promise<GarminHistory> {
    return this.history.get(session.user);
  }

  /** Nạp thêm lịch sử cũ; phần đầu chạy ngay, phần còn lại worker chạy dần ban đêm. */
  @Post("history")
  @HttpCode(HttpStatus.ACCEPTED)
  startHistory(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(HistoryLoadRequestSchema)) body: HistoryLoadRequest,
  ): Promise<GarminHistory> {
    return this.history.start(session.user, body.range);
  }

  @Post("history/pause")
  @HttpCode(HttpStatus.OK)
  pauseHistory(@CurrentSession() session: AuthSession): Promise<GarminHistory> {
    return this.history.pause(session.user);
  }

  @Post("history/resume")
  @HttpCode(HttpStatus.ACCEPTED)
  resumeHistory(@CurrentSession() session: AuthSession): Promise<GarminHistory> {
    return this.history.resume(session.user);
  }

  /** Huỷ phần chưa nạp; dữ liệu đã nạp giữ nguyên. */
  @Post("history/cancel")
  @HttpCode(HttpStatus.OK)
  cancelHistory(@CurrentSession() session: AuthSession): Promise<GarminHistory> {
    return this.history.cancel(session.user);
  }
}
