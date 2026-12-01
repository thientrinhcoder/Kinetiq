import { HttpException } from "@nestjs/common";
import type { ApiError, ErrorCode, ErrorDetail } from "@kinetiq/contracts";

/** Lỗi đã mang sẵn mã theo hợp đồng; bộ lọc trả nguyên thân này cho client. */
export class ApiException extends HttpException {
  constructor(status: number, code: ErrorCode, message: string, details?: ErrorDetail[]) {
    const body: ApiError = { error: { code, message, ...(details ? { details } : {}) } };
    super(body, status);
  }
}
