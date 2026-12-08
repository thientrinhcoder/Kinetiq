import { describe, it } from "vitest";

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
