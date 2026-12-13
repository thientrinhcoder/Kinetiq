import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post } from "@nestjs/common";
import type {
  CreateLabResultsRequest,
  LabResult,
  LabResultListResponse,
  UpdateLabResultRequest,
} from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { CreateLabResultsBodyPipe, UpdateLabResultBodyPipe } from "./lab-results-body.pipe.js";
import { LabResultsService } from "./lab-results.service.js";

/**
 * Kết quả xét nghiệm của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. Như `ProfileController`,
 * route này bị chặn khi đang dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED). Dòng của người khác trả 404.
 */
@Controller("me/lab-results")
export class LabResultsController {
  constructor(@Inject(LabResultsService) private readonly labResults: LabResultsService) {}

  /** Mới nhất trước; chưa có kết quả nào thì `{ results: [] }`. */
  @Get()
  async list(@CurrentSession() session: AuthSession): Promise<LabResultListResponse> {
    return { results: await this.labResults.list(session) };
  }

  /** Thêm nhiều dòng của một lần khám trong một giao dịch, trả 201 với các dòng đã lưu. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentSession() session: AuthSession,
    @Body(new CreateLabResultsBodyPipe()) body: CreateLabResultsRequest,
  ): Promise<LabResultListResponse> {
    return { results: await this.labResults.create(session, body) };
  }

  @Patch(":id")
  update(
    @CurrentSession() session: AuthSession,
    @Param("id") id: string,
    @Body(new UpdateLabResultBodyPipe()) body: UpdateLabResultRequest,
  ): Promise<LabResult> {
    return this.labResults.update(session, id, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentSession() session: AuthSession, @Param("id") id: string): Promise<void> {
    return this.labResults.remove(session, id);
  }
}
