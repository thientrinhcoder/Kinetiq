import { z } from "zod";
import { AI_CHAT_ERROR_CODES } from "./assistant.js";

/** Mã lỗi ổn định mà mọi client (web, mobile) dựa vào để xử lý. */
export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "RATE_LIMITED",
  /** Nguồn dữ liệu chưa kết nối hoặc kết nối không dùng được (key sai, cần nhập lại); HTTP 409. */
  "SOURCE_NOT_CONNECTED",
  /** Thao tác trái với trạng thái hiện có của dữ liệu (ví dụ bỏ qua ngày nhật ký đã ghi, đủ số mục); HTTP 409. */
  "CONFLICT",
  /** Phụ thuộc nội bộ (hàng đợi job) tạm không dùng được, thao tác chưa có hiệu lực; HTTP 503. */
  "SERVICE_UNAVAILABLE",
  /** Tính năng đã tắt trên máy chủ này (ví dụ đọc phiếu khám khi chưa có khoá Claude API); HTTP 503. */
  "FEATURE_DISABLED",
  "INTERNAL",
  /** Trợ lý AI: lỗi khoá, hãng AI, đồng ý và lượt dùng; cùng mã với sự kiện `error` của luồng trò chuyện. */
  ...AI_CHAT_ERROR_CODES,
] as const;

export const ErrorCodeSchema = z.enum(ERROR_CODES).meta({ id: "ErrorCode" });
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

/** Mô tả một trường sai; `path` rỗng nghĩa là lỗi ở gốc body. */
export const ErrorDetailSchema = z
  .object({
    path: z.string(),
    message: z.string().min(1),
  })
  .meta({ id: "ErrorDetail" });
export type ErrorDetail = z.infer<typeof ErrorDetailSchema>;

/** Thân phản hồi lỗi chung: `{ error: { code, message, details? } }`. */
export const ApiErrorSchema = z
  .object({
    error: z.object({
      code: ErrorCodeSchema,
      message: z.string().min(1),
      details: z.array(ErrorDetailSchema).optional(),
    }),
  })
  .meta({ id: "ApiError" });
export type ApiError = z.infer<typeof ApiErrorSchema>;
