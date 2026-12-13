import { Controller, Get, HttpCode, HttpStatus, Inject, Post, UploadedFile, UseInterceptors, Body } from "@nestjs/common";
import type { ExtractLabResultsResponse, LabExtractStatusResponse } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { LabExtractUploadInterceptor } from "./lab-extract-upload.interceptor.js";
import type { UploadedLabFile } from "./lab-extract-file.js";
import { LabExtractService } from "./lab-extract.service.js";

/**
 * Đọc phiếu khám của chính người đang đăng nhập bằng Claude. Như `LabResultsController`, route bị chặn khi đang dùng
 * mật khẩu tạm. Không nhận mã người dùng từ ngoài; kết quả đọc không được lưu (lưu đi qua `POST /api/me/lab-results`).
 */
@Controller("me/lab-results/extract")
export class LabExtractController {
  constructor(@Inject(LabExtractService) private readonly extractor: LabExtractService) {}

  /** Tính năng có bật không (có khoá Claude API) và số lượt còn lại hôm nay; không tính lượt. */
  @Get("status")
  status(@CurrentSession() session: AuthSession): Promise<LabExtractStatusResponse> {
    return this.extractor.status(session);
  }

  /** Multipart: tệp ở trường `file`, trường `consent` là `"true"`. Trả 200 với các dòng đọc được. */
  @Post()
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(LabExtractUploadInterceptor)
  extract(
    @CurrentSession() session: AuthSession,
    @UploadedFile() file: UploadedLabFile | undefined,
    @Body() fields: unknown,
  ): Promise<ExtractLabResultsResponse> {
    return this.extractor.extract(session, file, fields);
  }
}
