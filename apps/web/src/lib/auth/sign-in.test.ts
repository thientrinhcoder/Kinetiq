import { describe, it } from "vitest";

describe("signInWithEmail (API thật)", () => {
  describe("ca thường", () => {
    it.todo("gửi POST /api/auth/sign-in/email với thân JSON { email, password } và credentials 'include'");
    it.todo("đăng nhập 200 rồi gọi GET /api/me, trả { kind: 'signed-in', user } với SessionUser của hợp đồng");
    it.todo("tài khoản admin@kinetiq.local có mustChangePassword false trả user giữ nguyên cờ đó");
    it.todo("tài khoản lan.tran@kinetiq.local có mustChangePassword true trả user mang cờ true");
  });

  describe("ca biên", () => {
    it.todo("email có khoảng trắng hai đầu đã được LoginForm bỏ trước, sign-in gửi nguyên giá trị nhận được");
    it.todo("đăng nhập 200 nhưng GET /api/me trả 401 thì trả unavailable, không coi là đã đăng nhập");
    it.todo("GET /api/me trả thân lệch MeResponseSchema thì trả unavailable");
  });

  describe("ca lỗi", () => {
    it.todo("401 INVALID_CREDENTIALS attemptsRemaining 3 trả { kind: 'rejected' } với lỗi đó");
    it.todo("401 INVALID_CREDENTIALS attemptsRemaining 1 trả lỗi mang attemptsRemaining 1");
    it.todo("423 ACCOUNT_LOCKED retryAfterSeconds 690 trả lỗi mang retryAfterSeconds 690");
    it.todo("403 PASSWORD_CHANGE_REQUIRED trả rejected với mã PASSWORD_CHANGE_REQUIRED");
    it.todo("mất mạng khi gửi trả { kind: 'offline' }");
    it.todo("500 trả { kind: 'unavailable' }");
  });
});
