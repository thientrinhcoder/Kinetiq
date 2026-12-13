import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import {
  ExtractLabResultsResponseSchema,
  type ExtractLabResultsResponse,
  type LabExtractStatusResponse,
} from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";
import type { UserContextSession } from "../database/user-context.service.js";
import { LAB_EXTRACT_CONFIG, type LabExtractConfig } from "./lab-extract.config.js";
import { LabExtractClaudeReader, LabExtractReadError } from "./lab-extract-claude.reader.js";
import { assertConsent, assertValidLabFile, type UploadedLabFile } from "./lab-extract-file.js";
import { LabExtractUsageService } from "./lab-extract-usage.service.js";

export const LAB_EXTRACT_DISABLED_MESSAGE =
  "Tính năng đọc phiếu khám chưa được bật trên Kinetiq này. Bạn vẫn nhập tay được.";
export const LAB_EXTRACT_UNAVAILABLE_MESSAGE =
  "Dịch vụ đọc phiếu đang tạm lỗi. Lượt này không bị trừ. Hãy thử lại sau ít phút hoặc nhập tay.";
export const LAB_EXTRACT_UNREADABLE_MESSAGE =
  "Chưa đọc được phiếu này. Ảnh có thể bị mờ, nghiêng hoặc thiếu sáng, hoặc PDF bị khoá. Lượt này không bị trừ. Hãy chụp lại thẳng và rõ hơn, hoặc nhập tay.";

export function labExtractRateLimitedMessage(dailyLimit: number): string {
  return `Bạn đã dùng hết ${dailyLimit} lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai.`;
}

/**
 * Đọc phiếu khám của chính người gọi. Thứ tự: kiểm đồng ý và tệp (400) → kiểm tính năng bật (503
 * FEATURE_DISABLED) → tính một lượt (429 khi hết) → gọi Claude. Lượt tính xong trước khi gọi Claude và chỉ được
 * trả lại khi Claude lỗi; người dùng huỷ hay ngắt kết nối thì không hoàn. Không ghi gì vào database ngoài bộ đếm.
 * Log chỉ có mã người dùng, kích thước, thời gian và số dòng: không bao giờ có tên tệp, giá trị hay phản hồi Claude.
 */
@Injectable()
export class LabExtractService {
  private readonly logger = new Logger(LabExtractService.name);

  constructor(
    @Inject(LabExtractClaudeReader) private readonly reader: LabExtractClaudeReader,
    @Inject(LabExtractUsageService) private readonly usage: LabExtractUsageService,
    @Inject(LAB_EXTRACT_CONFIG) private readonly config: LabExtractConfig,
  ) {}

  async status(session: UserContextSession): Promise<LabExtractStatusResponse> {
    return {
      enabled: this.reader.enabled,
      dailyLimit: this.config.dailyLimit,
      remainingToday: await this.usage.remaining(session),
    };
  }

  async extract(
    session: UserContextSession,
    file: UploadedLabFile | undefined,
    fields: unknown,
  ): Promise<ExtractLabResultsResponse> {
    assertConsent(fields);
    const kind = assertValidLabFile(file);
    if (!file) throw new Error("LabExtractService: tệp đã kiểm nhưng mất");
    if (!this.reader.enabled) {
      throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "FEATURE_DISABLED", LAB_EXTRACT_DISABLED_MESSAGE);
    }

    const now = new Date();
    const remaining = await this.usage.consume(session, now);
    if (remaining === null) {
      throw new ApiException(
        HttpStatus.TOO_MANY_REQUESTS,
        "RATE_LIMITED",
        labExtractRateLimitedMessage(this.config.dailyLimit),
      );
    }

    const started = Date.now();
    try {
      const extraction = await this.reader.read(file.buffer, kind);
      this.logger.log(
        `Đã đọc phiếu: user=${session.user.id} size=${file.size}B ms=${Date.now() - started} items=${extraction.items.length}`,
      );
      return ExtractLabResultsResponseSchema.parse({ ...extraction, remainingToday: remaining });
    } catch (error) {
      const failure = error instanceof LabExtractReadError ? error : null;
      this.logger.warn(
        `Đọc phiếu lỗi: user=${session.user.id} size=${file.size}B ms=${Date.now() - started} kind=${failure?.kind ?? "internal"}${failure?.upstreamStatus ? ` upstream=${failure.upstreamStatus}` : ""}`,
      );
      // Claude lỗi thì người dùng không nhận được gì, nên trả lượt. Việc trả lượt lỗi cũng không che lỗi gốc.
      await this.usage.release(session, now).catch(() => {
        this.logger.error(`Không trả được lượt đọc phiếu: user=${session.user.id}`);
      });
      if (failure?.kind === "unreadable") {
        throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", LAB_EXTRACT_UNREADABLE_MESSAGE, [
          { path: "file", message: LAB_EXTRACT_UNREADABLE_MESSAGE },
        ]);
      }
      throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SERVICE_UNAVAILABLE", LAB_EXTRACT_UNAVAILABLE_MESSAGE);
    }
  }
}
