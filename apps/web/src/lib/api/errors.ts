import { AiChatErrorCodeSchema, type AiChatErrorCode, type ErrorCode, type ErrorDetail } from "@kinetiq/contracts";
import type { SchemaIssue } from "./schema";

/**
 * Loại lỗi màn hình cần phân biệt:
 * - `unauthorized` (401): chưa đăng nhập hoặc phiên hết hạn.
 * - `forbidden` (403): đã đăng nhập nhưng không có quyền.
 * - `rate_limited` (429): thao tác quá nhanh, xem `retryAfterSec`.
 * - `http`: mã lỗi HTTP khác (400, 404, 5xx…).
 * - `network`: không tới được máy chủ (mất mạng, ngoại tuyến, máy chủ tắt).
 * - `contract`: phản hồi không phải JSON hoặc lệch schema hợp đồng.
 */
export type ApiErrorKind =
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "http"
  | "network"
  | "contract";

export interface ApiClientErrorInit {
  kind: ApiErrorKind;
  /** Mã HTTP; không có với lỗi `network`. */
  status?: number;
  /** Mã lỗi ổn định từ thân `ApiErrorSchema`, nếu máy chủ trả đúng hợp đồng. */
  code?: ErrorCode;
  /** Lý do cụ thể khi một thao tác với hãng AI hỏng (`/api/me/ai/*`). */
  aiCode?: AiChatErrorCode;
  /** Thông điệp máy chủ (tiếng Việt) từ thân lỗi. */
  serverMessage?: string;
  details?: ReadonlyArray<ErrorDetail>;
  /** Số giây nên chờ trước khi thử lại: `error.retryAfterSec` trong thân 429, không có thì header `Retry-After`. */
  retryAfterSec?: number;
  /** Danh sách chỗ lệch khi kind là `contract`. */
  issues?: ReadonlyArray<SchemaIssue>;
  /** Có biết chắc trình duyệt đang ngoại tuyến không (kind `network`). */
  offline?: boolean;
  cause?: unknown;
}

const GENERIC_FAILURE = "Đã có lỗi xảy ra. Vui lòng thử lại sau.";

function waitText(seconds: number): string {
  return seconds < 60 ? `${seconds} giây` : `${Math.ceil(seconds / 60)} phút`;
}

/** Thông điệp tiếng Việt an toàn để hiển thị cho người dùng. */
export function userMessageFor(init: ApiClientErrorInit): string {
  switch (init.kind) {
    case "unauthorized":
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case "forbidden":
      return "Bạn không có quyền xem nội dung này.";
    case "rate_limited":
      return init.retryAfterSec === undefined
        ? "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút."
        : `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${waitText(init.retryAfterSec)}.`;
    case "network":
      return init.offline
        ? "Bạn đang ngoại tuyến. Kết nối mạng rồi thử lại."
        : "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";
    case "contract":
      return "Dữ liệu nhận về không đúng định dạng. Vui lòng thử lại sau.";
    case "http":
      // Thông điệp 4xx của máy chủ viết cho người dùng; 5xx có thể lộ chi tiết nội bộ.
      if (init.status !== undefined && init.status < 500 && init.serverMessage) {
        return init.serverMessage;
      }
      return GENERIC_FAILURE;
  }
}

/** Lỗi duy nhất mà lớp gọi API ném ra (trừ `AbortError` khi người gọi tự huỷ). */
export class ApiClientError extends Error {
  override readonly name = "ApiClientError";
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  readonly code: ErrorCode | undefined;
  readonly aiCode: AiChatErrorCode | undefined;
  /** Câu tiếng Việt máy chủ trả trong thân lỗi, nguyên văn. Chỉ hiển thị khi biết câu đó viết cho người dùng. */
  readonly serverMessage: string | undefined;
  readonly details: ReadonlyArray<ErrorDetail>;
  readonly retryAfterSec: number | undefined;
  readonly issues: ReadonlyArray<SchemaIssue>;
  /** Thông điệp tiếng Việt để hiển thị; `message` giữ mô tả kỹ thuật cho log. */
  readonly userMessage: string;

  constructor(init: ApiClientErrorInit) {
    const technical = [init.kind, init.status, init.code, init.serverMessage]
      .filter((part) => part !== undefined)
      .join(" ");
    super(technical, { cause: init.cause });
    this.kind = init.kind;
    this.status = init.status;
    this.code = init.code;
    this.aiCode = init.aiCode;
    this.serverMessage = init.serverMessage;
    this.details = init.details ?? [];
    this.retryAfterSec = init.retryAfterSec;
    this.issues = init.issues ?? [];
    this.userMessage = userMessageFor(init);
  }
}

export function isApiClientError(error: unknown): error is ApiClientError {
  return error instanceof ApiClientError;
}

/**
 * Đọc header `Retry-After` thành số giây chờ: số nguyên không âm, hoặc ngày HTTP
 * (đổi thành số giây còn lại, làm tròn lên). Giá trị khác trả `undefined`.
 */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | undefined {
  const value = header?.trim();
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  // Ngày HTTP luôn có chữ (tên thứ, tháng); chặn chuỗi số như "-5" hay "1.5" bị Date.parse nhận.
  if (!/[a-z]/i.test(value)) return undefined;
  const at = Date.parse(value);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

/**
 * Đọc `error.retryAfterSec` trong thân 429 (ví dụ `SyncCooldownError` của `POST /api/sync`). Chỉ nhận số
 * nguyên dương; thân khác (không phải JSON, thiếu trường, số âm, số lẻ) trả `undefined` để dùng header.
 */
export function retryAfterFromBody(body: unknown): number | undefined {
  if (typeof body !== "object" || body === null || !("error" in body)) return undefined;
  const error: unknown = body.error;
  if (typeof error !== "object" || error === null || !("retryAfterSec" in error)) return undefined;
  const value: unknown = error.retryAfterSec;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
}

/** Mã lỗi AI trong thân lỗi: ở `error.code`, hoặc trong `path` hay `message` của một `details[]`. Thân khác trả `undefined`. */
export function aiCodeFromBody(body: unknown): AiChatErrorCode | undefined {
  if (typeof body !== "object" || body === null || !("error" in body)) return undefined;
  const error = body.error as { code?: unknown; details?: unknown } | null;
  if (typeof error !== "object" || error === null) return undefined;
  const details = Array.isArray(error.details) ? (error.details as { path?: unknown; message?: unknown }[]) : [];
  for (const candidate of [error.code, ...details.flatMap((detail) => [detail?.path, detail?.message])]) {
    const parsed = AiChatErrorCodeSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }
  return undefined;
}
