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
