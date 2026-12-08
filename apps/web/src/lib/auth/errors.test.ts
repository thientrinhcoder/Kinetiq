import { describe, it } from "vitest";

describe("toAuthFailure: chuyển phản hồi lỗi về AuthApiError của hợp đồng", () => {
  describe("ca thường", () => {
    it.todo("thân đúng AuthApiError INVALID_CREDENTIALS kèm attemptsRemaining 3 trả nguyên lỗi đó");
    it.todo("thân INVALID_CREDENTIALS kèm attemptsRemaining 1 giữ attemptsRemaining 1");
    it.todo("thân ACCOUNT_LOCKED kèm retryAfterSeconds 690 giữ nguyên 690");
    it.todo("thân PASSWORD_CHANGE_REQUIRED trả mã PASSWORD_CHANGE_REQUIRED");
    it.todo("thân UNAUTHENTICATED trả mã UNAUTHENTICATED");
    it.todo("lỗi mạng (fetch ném TypeError) chuyển thành { kind: 'offline' }");
  });

  describe("ca biên: hình dạng lỗi khác hợp đồng", () => {
    it.todo("thân phẳng { code: 'INVALID_EMAIL_OR_PASSWORD' } của Better Auth chuyển thành INVALID_CREDENTIALS");
    it.todo("thân phẳng { code: 'INVALID_CREDENTIALS', attemptsRemaining: 2 } đưa attemptsRemaining vào details");
    it.todo("HTTP 423 không có thân thì thành ACCOUNT_LOCKED, retryAfterSeconds đọc từ header Retry-After");
    it.todo("HTTP 423 thiếu cả thân lẫn Retry-After thì retryAfterSeconds mặc định 900 (15 phút)");
    it.todo("ACCOUNT_LOCKED thiếu details.retryAfterSeconds nhưng có Retry-After: 120 thì dùng 120");
    it.todo("HTTP 401 không thân ở đăng nhập thành INVALID_CREDENTIALS, không có attemptsRemaining");
    it.todo("HTTP 401 không thân khi lấy phiên thành UNAUTHENTICATED");
    it.todo("thông điệp tiếng Việt lấy theo hợp đồng, không dùng message tiếng Anh của Better Auth");
  });

  describe("ca lỗi", () => {
    it.todo("HTTP 500 thì thành { kind: 'unavailable', status: 500 }");
    it.todo("HTTP 429 giới hạn tần suất thì thành unavailable, không hiển thị như khoá tài khoản");
    it.todo("thân không phải JSON với HTTP 502 thì thành unavailable");
    it.todo("mã lạ 'SOMETHING_ELSE' với HTTP 400 thì thành unavailable");
    it.todo("AbortError do người gọi huỷ được ném lại, không chuyển thành offline");
  });
});
