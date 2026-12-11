import { describe, it } from "vitest";

describe("GET /api/me", () => {
  it.todo("có cookie phiên hợp lệ thì trả 200 { user: { id, email, name, role, mustChangePassword, hasPasskey } }");
  it.todo("không cookie, có Authorization: Bearer <token từ set-auth-token> thì trả 200 cùng người dùng");
  it.todo("hasPasskey = true sau khi đăng ký một passkey, = false khi chưa có");
  it.todo("mustChangePassword = true với tài khoản cũ đang dùng mật khẩu tạm, vẫn trả 200 không phải 403");
  it.todo("thành viên vừa vào bằng link mời, chưa có passkey: 200 với hasPasskey false, không phải 403 PASSKEY_REQUIRED");
  it.todo("biên: gọi qua cổng web http://localhost:4211/api/me (rewrite) cho cùng kết quả như gọi thẳng API");
  it.todo("lỗi: không cookie, không bearer thì 401 UNAUTHENTICATED \"Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.\"");
  it.todo("lỗi: bearer sai, đã đăng xuất hoặc phiên hết hạn thì 401 UNAUTHENTICATED");
  it.todo("lỗi: role trong DB ngoài admin/member thì 500 INTERNAL, không trả dữ liệu lệch hợp đồng");
});

describe("POST /api/me/password", () => {
  it.todo("đúng mật khẩu hiện tại, mật khẩu mới \"BuoiSang07giay\" thì 204 không thân");
  it.todo("sau khi đổi: phiên hiện tại vẫn gọi GET /api/me được, phiên ở thiết bị khác nhận 401 UNAUTHENTICATED");
  it.todo("sau khi đổi: đăng nhập bằng mật khẩu cũ nhận 401 INVALID_CREDENTIALS");
  it.todo("người đang mustChangePassword gọi được và sau đó GET /api/me trả mustChangePassword false");
  it.todo("lỗi: sai mật khẩu hiện tại thì 400 WRONG_CURRENT_PASSWORD \"Mật khẩu hiện tại không đúng.\"");
  it.todo("lỗi: mật khẩu mới yếu thì 400 WEAK_PASSWORD");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
});
