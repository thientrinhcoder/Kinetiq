import { describe, it } from "vitest";

describe("AuthGuard", () => {
  it.todo("cookie kinetiq.session_token hợp lệ thì cho qua và gắn authSession vào request");
  it.todo("Authorization: Bearer <token từ set-auth-token> hợp lệ thì cho qua");
  it.todo("route @Public() như GET /api/health cho qua khi không có phiên");
  it.todo("mustChangePassword: GET /api/me và POST /api/me/password vẫn cho qua");
  it.todo("lỗi: không cookie, không bearer thì 401 UNAUTHENTICATED");
  it.todo("lỗi: bearer sai chữ ký, phiên bị thu hồi hoặc hết hạn thì 401 UNAUTHENTICATED");
  it.todo("lỗi: mustChangePassword mà gọi POST /api/sync hoặc POST /api/admin/users/reset-password thì 403 PASSWORD_CHANGE_REQUIRED");
});
