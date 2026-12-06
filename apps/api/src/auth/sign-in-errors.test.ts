import { describe, it } from "vitest";

describe("lỗi đăng nhập theo AuthApiErrorSchema", () => {
  it.todo("invalidCredentialsError(3) trả 401 { error: { code: \"INVALID_CREDENTIALS\", message: \"Email hoặc mật khẩu không đúng.\", details: { attemptsRemaining: 3 } } }");
  it.todo("invalidCredentialsError(1) dùng lời \"… Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.\"");
  it.todo("biên: invalidCredentialsError() không có khoá details");
  it.todo("accountLockedError(690) trả 423, lời \"… Thử lại sau 12 phút.\", details.retryAfterSeconds 690 và header Retry-After: 690");
  it.todo("authApiError(\"WEAK_PASSWORD\") trả 400 với lời của quy tắc 4");
});

describe("normalizeSignInErrorBody: lỗi trước hook của Better Auth", () => {
  it.todo("400 INVALID_EMAIL (email sai định dạng) thành 401 INVALID_CREDENTIALS không kèm details");
  it.todo("400 VALIDATION_ERROR (thiếu password) và 400 BAD_REQUEST (JSON hỏng) thành 401 INVALID_CREDENTIALS");
  it.todo("403 INVALID_ORIGIN và 403 BANNED_USER thành 403 FORBIDDEN");
  it.todo("biên: thân đã đúng AuthApiErrorSchema và đúng mã HTTP thì trả undefined, giữ nguyên phản hồi");
  it.todo("thân ACCOUNT_LOCKED ném từ hook after nhưng mang mã 401 của lỗi gốc thì sửa thành 423, giữ header Retry-After");
  it.todo("biên: 429 và 500 giữ nguyên phản hồi gốc");
});
