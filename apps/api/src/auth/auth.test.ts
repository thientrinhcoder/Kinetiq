import { describe, it } from "vitest";

describe("createAuth: cấu hình Better Auth", () => {
  it.todo("POST /api/auth/sign-in/email đúng email và mật khẩu trả 200, cookie kinetiq.session_token HttpOnly SameSite=Lax và header set-auth-token");
  it.todo("cookie không có Secure khi KINETIQ_AUTH_URL là http://localhost, có Secure khi là https");
  it.todo("phiên hết hạn sau 30 ngày; dùng lại sau hơn 1 ngày thì expiresAt được gia hạn");
  it.todo("lỗi: POST /api/auth/sign-up/email bị từ chối vì đã tắt đăng ký công khai");
  it.todo("lỗi: sai mật khẩu và email không tồn tại nhận cùng một lỗi 401");
  it.todo("người dùng tạo mới mặc định role member và mustChangePassword false");
  it.todo("lỗi: client không gửi được mustChangePassword hay role khi tạo hoặc cập nhật hồ sơ");
  it.todo("passkey: đăng ký và đăng nhập được ở origin web http://localhost:4211 lẫn http://localhost:4111 với rpID localhost");
  it.todo("lỗi: passkey từ origin lạ, ví dụ http://evil.localhost:4211, bị từ chối");
  it.todo("lỗi: yêu cầu POST có cookie mà Origin không thuộc trustedOrigins bị từ chối 403");
});

describe("createAuth: khoá tạm trên /sign-in/email", () => {
  it.todo("sai mật khẩu lần 1 đến 4 trả 401 INVALID_CREDENTIALS với attemptsRemaining 4, 3, 2, 1");
  it.todo("lần sai thứ 5 trả 423 ACCOUNT_LOCKED, retryAfterSeconds 900, header Retry-After: 900");
  it.todo("đang khoá mà nhập đúng mật khẩu vẫn trả 423 ACCOUNT_LOCKED, không tạo phiên");
  it.todo("đăng nhập đúng trước khi bị khoá đặt lại bộ đếm: lần sai kế tiếp lại có attemptsRemaining 4");
  it.todo("email không tồn tại nhận cùng mã, lời và attemptsRemaining như tài khoản thật, lần thứ 5 cũng bị khoá");
  it.todo("passkey vẫn đăng nhập được khi tài khoản đang khoá bằng mật khẩu");
  it.todo("đăng nhập bằng mật khẩu tạm (mustChangePassword) vẫn trả 200 và tạo phiên");
  it.todo("lỗi: tài khoản bị cấm (banned) trả 403 FORBIDDEN theo AuthApiErrorSchema");
});

describe("createAuth: chặn tạo người dùng và mật khẩu yếu", () => {
  it.todo("chỉ /admin/create-user tạo được người dùng; tạo từ đường khác bị databaseHooks từ chối 403 FORBIDDEN");
  it.todo("POST /api/auth/change-password bị tắt (404), đổi mật khẩu đi qua POST /api/me/password");
  it.todo("lỗi: /admin/create-user với mật khẩu \"abcdefghij\" (không có số) trả 400 WEAK_PASSWORD");
  it.todo("lỗi: /admin/set-user-password với newPassword \"0123456789\" trả 400 WEAK_PASSWORD");
});
