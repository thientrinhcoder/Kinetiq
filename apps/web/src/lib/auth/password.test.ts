import { describe, it } from "vitest";

describe("requestPasswordChange: POST /api/me/password", () => {
  describe("ca thường", () => {
    it.todo("gửi { currentPassword, newPassword } dạng JSON kèm cookie (credentials: 'include')");
    it.todo("máy chủ trả 204 không thân thì kết quả { kind: 'changed' }");
  });
  describe("ca biên", () => {
    it.todo("mật khẩu mới trùng mật khẩu hiện tại thì trả same-password, không gọi fetch");
    it.todo("mật khẩu có dấu 'Mậtkhẩu2026' được gửi nguyên văn, không chuẩn hoá");
  });
  describe("ca lỗi", () => {
    it.todo("400 WRONG_CURRENT_PASSWORD thành rejected với lời 'Mật khẩu hiện tại không đúng.'");
    it.todo("400 WEAK_PASSWORD thành rejected với lời 'Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số.'");
    it.todo("401 không thân thành rejected UNAUTHENTICATED (phiên đã hết hoặc bị thu hồi)");
    it.todo("400 VALIDATION_FAILED (mã ngoài hợp đồng auth) thành unavailable");
    it.todo("500 thành { kind: 'unavailable', status: 500 }");
    it.todo("fetch ném TypeError (mất mạng) thành { kind: 'offline' }");
  });
});

describe("changePassword: chọn nguồn theo NEXT_PUBLIC_KINETIQ_DATA_SOURCE", () => {
  it.todo("chế độ api gọi requestPasswordChange");
  it.todo("chế độ mock gọi dịch vụ mật khẩu giả, không gọi fetch");
  it.todo("chế độ mock với mật khẩu mới trùng mật khẩu hiện tại trả same-password ngay");
  it.todo("getMockPasswordService trả cùng một thể hiện cho password.ts và admin.ts");
});

describe("changePasswordFailureKind", () => {
  it.todo("WRONG_CURRENT_PASSWORD thành 'wrong-current-password'");
  it.todo("WEAK_PASSWORD thành 'weak-password'");
  it.todo("same-password giữ 'same-password'");
  it.todo("UNAUTHENTICATED thành 'session-ended' để đọc lại phiên");
  it.todo("offline thành 'offline', unavailable thành 'unavailable'");
  it.todo("mã khác như FORBIDDEN hoặc ACCOUNT_LOCKED thành 'unavailable'");
});
