import { Logger, type ArgumentsHost } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiExceptionFilter, describeError } from "./api-exception.filter.js";

/** Dạng lỗi truy vấn của drizzle: thông điệp chép tham số, lỗi Postgres nằm ở `cause`. */
function queryError(): Error {
  const cause = Object.assign(new Error("invalid byte sequence"), { code: "22021", detail: "câu hỏi riêng tư" });
  const error = new Error("Failed query: insert into ai_messages params: câu hỏi riêng tư", { cause });
  error.name = "DrizzleQueryError";
  return error;
}

describe("ApiExceptionFilter: log lỗi không chép nội dung người dùng", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lỗi truy vấn chỉ ghi tên lỗi và SQLSTATE", () => expect(describeError(queryError())).toBe("DrizzleQueryError (SQLSTATE 22021)"));
  it("lỗi khác chỉ ghi tên", () => {
    expect(describeError(new TypeError("mục tiêu của tôi"))).toBe("TypeError");
    expect(describeError("mục tiêu của tôi")).toBe("lỗi không rõ (string)");
  });
  it("catch() ghi đúng chuỗi đó và trả 500 INTERNAL", () => {
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
    const json = vi.fn();
    const response = { setHeader: vi.fn(), status: vi.fn(() => ({ json })) };
    new ApiExceptionFilter().catch(queryError(), { switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost);
    expect(log.mock.calls).toEqual([["DrizzleQueryError (SQLSTATE 22021)"]]);
    expect(response.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(json.mock.calls)).not.toContain("riêng tư");
  });
});

describe("ApiExceptionFilter: chuẩn hoá mọi lỗi về { error: { code, message, details? } }", () => {
  it.todo("giữ nguyên code, message, details của ApiException");
  it.todo("ánh xạ NotFoundException sang 404 NOT_FOUND");
  it.todo("ánh xạ UnauthorizedException và ForbiddenException sang UNAUTHORIZED và FORBIDDEN");
  it.todo("ánh xạ ThrottlerException sang 429 RATE_LIMITED, phản hồi có header Retry-After");
  it.todo("biên: lỗi body-parser (JSON hỏng) thành 400 VALIDATION_FAILED");
  it.todo("lỗi: lỗi không xác định thành 500 INTERNAL, không lộ stack hay message gốc");
  it.todo("giữ nguyên thân AuthApiException, ví dụ 401 UNAUTHENTICATED và 423 ACCOUNT_LOCKED kèm details.retryAfterSeconds");
  it.todo("mọi thân lỗi trả về đều parse được bằng ApiErrorSchema hoặc AuthApiErrorSchema");
});

describe("ApiExceptionFilter: giãn cách đồng bộ", () => {
  it.todo("SyncCooldownException trả 429 giữ nguyên retryAfterSec và nextAllowedAt, đặt header Retry-After bằng retryAfterSec");
  it.todo("biên: 429 của ThrottlerGuard vẫn trả ApiError RATE_LIMITED, không có retryAfterSec trong thân");
  it.todo("biên: ApiException 409 VALIDATION_FAILED có details được trả nguyên thân");
});
