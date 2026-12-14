import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Put, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import type {
  JournalDay,
  JournalDayListResponse,
  JournalPrompt,
  JournalSettings,
  PutJournalDayRequest,
  PutJournalSettingsRequest,
} from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import {
  JournalDateParamPipe,
  JournalRangeQueryPipe,
  putJournalDayBody,
  putJournalSettingsBody,
  type JournalDateRange,
} from "./journal-body.pipe.js";
import { JournalDaysService } from "./journal-days.service.js";

/**
 * Nhật ký từng ngày, cài đặt nhắc và lời nhắc của chính người đang đăng nhập; không nhận mã người dùng từ ngoài.
 * Như `ProfileController`, route này bị chặn khi đang dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED).
 */
@Controller("me/journal")
export class JournalDaysController {
  constructor(@Inject(JournalDaysService) private readonly journal: JournalDaysService) {}

  @Get("settings")
  settings(@CurrentSession() session: AuthSession): Promise<JournalSettings> {
    return this.journal.getSettings(session);
  }

  @Put("settings")
  putSettings(
    @CurrentSession() session: AuthSession,
    @Body(putJournalSettingsBody()) body: PutJournalSettingsRequest,
  ): Promise<JournalSettings> {
    return this.journal.putSettings(session, body);
  }

  /**
   * `null` khi không cần hiện gì; `evening` là form cuối ngày, `backfill` là thẻ điền bù hôm qua. Ghi thân bằng
   * `res.json` vì Nest gửi thân rỗng khi handler trả `null`, còn hợp đồng cần đúng JSON `null`.
   */
  @Get("prompt")
  async prompt(@CurrentSession() session: AuthSession, @Res() res: Response): Promise<void> {
    const prompt: JournalPrompt = await this.journal.prompt(session);
    res.status(HttpStatus.OK).json(prompt);
  }

  /** Lịch sử `?from&to` (tối đa 62 ngày), mỗi ngày một phần tử, ngày chưa ghi là `empty`. */
  @Get("days")
  async list(
    @CurrentSession() session: AuthSession,
    @Query(new JournalRangeQueryPipe()) range: JournalDateRange,
  ): Promise<JournalDayListResponse> {
    return { days: await this.journal.list(session, range) };
  }

  @Get("days/:date")
  get(@CurrentSession() session: AuthSession, @Param("date", new JournalDateParamPipe()) date: string): Promise<JournalDay> {
    return this.journal.get(session, date);
  }

  /** Ghi cả ngày trong một giao dịch; 503 khi đổi mục Ốm mà chưa xếp được job tính lại điểm. */
  @Put("days/:date")
  put(
    @CurrentSession() session: AuthSession,
    @Param("date", new JournalDateParamPipe()) date: string,
    @Body(putJournalDayBody()) body: PutJournalDayRequest,
  ): Promise<JournalDay> {
    return this.journal.put(session, date, body);
  }

  /** Bỏ qua ngày chưa điền; ngày đã điền thì 409. */
  @Post("days/:date/skip")
  @HttpCode(HttpStatus.OK)
  skip(@CurrentSession() session: AuthSession, @Param("date", new JournalDateParamPipe()) date: string): Promise<JournalDay> {
    return this.journal.skip(session, date);
  }

  /** Ngày gần nhất trước `:date` đã điền, chỉ giữ mục đang bật; chưa có thì 404. */
  @Get("days/:date/suggestion")
  suggestion(
    @CurrentSession() session: AuthSession,
    @Param("date", new JournalDateParamPipe()) date: string,
  ): Promise<JournalDay> {
    return this.journal.suggestion(session, date);
  }
}
