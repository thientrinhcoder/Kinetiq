import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  type NestInterceptor,
  PayloadTooLargeException,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { LAB_EXTRACT_LIMITS } from "@kinetiq/contracts";
import type { Observable } from "rxjs";
import { ApiException } from "../common/api-exception.js";
import { LAB_FILE_TOO_LARGE_MESSAGE } from "./lab-extract-file.js";

export const LAB_UPLOAD_MALFORMED_MESSAGE =
  "Yêu cầu gửi tệp không đúng dạng. Hãy gửi một tệp ở trường file và trường consent, hoặc nhập tay.";

/**
 * Nhận multipart bằng multer ở bộ nhớ (không `dest`, không `storage` thì multer giữ tệp trong `Buffer`, không ghi
 * đĩa). Tệp ở trường `file`, một tệp mỗi lượt; multer cắt ở mức PDF tối đa, kiểm chi tiết theo loại tệp ở
 * `assertValidLabFile`. Lỗi của multer đổi thành 400 tiếng Việt thay vì 413 hay 500 của Nest. Yêu cầu không
 * phải multipart đi qua nguyên vẹn để bước kiểm trường báo thiếu tệp.
 */
@Injectable()
export class LabExtractUploadInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LabExtractUploadInterceptor.name);
  private readonly upload = new (FileInterceptor("file", {
    limits: { fileSize: LAB_EXTRACT_LIMITS.maxPdfBytes, files: 1, fields: 4, fieldSize: 256 },
  }))();

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    try {
      return await this.upload.intercept(context, next);
    } catch (error) {
      if (error instanceof ApiException) throw error;
      if (error instanceof PayloadTooLargeException) {
        throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", LAB_FILE_TOO_LARGE_MESSAGE, [
          { path: "file", message: LAB_FILE_TOO_LARGE_MESSAGE },
        ]);
      }
      // Chỉ ghi tên lỗi: thông điệp của multer có thể kèm tên trường hay tên tệp do client gửi.
      this.logger.warn(`Không nhận được multipart: ${error instanceof Error ? error.name : "lỗi lạ"}${error instanceof HttpException ? ` (${error.getStatus()})` : ""}`);
      throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", LAB_UPLOAD_MALFORMED_MESSAGE, [
        { path: "file", message: LAB_UPLOAD_MALFORMED_MESSAGE },
      ]);
    }
  }
}
