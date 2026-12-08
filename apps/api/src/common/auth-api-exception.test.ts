import { describe, it } from "vitest";

describe("AuthApiException", () => {
  it.todo("UNAUTHENTICATED trả 401 với lời \"Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.\"");
  it.todo("mỗi mã lấy đúng HTTP theo AUTH_ERROR_STATUS: 401, 423, 403, 400, 401, 403");
  it.todo("ACCOUNT_LOCKED kèm details { retryAfterSeconds: 690 } và lời riêng truyền vào");
  it.todo("biên: không truyền details thì thân lỗi không có khoá details");
  it.todo("thân lỗi parse được bằng AuthApiErrorSchema và đi qua ApiExceptionFilter nguyên vẹn");
});
