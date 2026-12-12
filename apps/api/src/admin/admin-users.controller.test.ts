import { describe, it } from "vitest";

describe("GET /api/admin/users", () => {
  it.todo("Admin gọi thì 200 { users } gồm cả Admin, mỗi phần tử có id, email, name, role, mustChangePassword, hasPasskey, inviteExpiresAt, createdAt ISO 8601");
  it.todo("thứ tự: Admin \"Nguyễn Minh Anh\" đứng đầu, rồi \"Trần Thị Lan\" tạo 07/12/2026 08:30, rồi \"Nguyễn Minh Khôi\" tạo 07/12/2026 09:15");
  it.todo("người vừa tạo qua POST /api/admin/users hiện ngay trong danh sách với hasPasskey false và inviteExpiresAt; mở link rồi thì inviteExpiresAt null");
  it.todo("biên: gia đình chỉ có Admin thì users có đúng một phần tử role admin");
  it.todo("lỗi: member gọi thì 403 FORBIDDEN \"Bạn không có quyền thực hiện thao tác này.\"");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
  it.todo("lỗi: Admin đang dùng mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED");
});

describe("POST /api/admin/users", () => {
  it.todo("Admin gửi { name: \"Trần Thị Lan\", email: \"lan.tran@kinetiq.local\" } thì 201 { user, invite } với role member, hasPasskey false, inviteExpiresAt bằng invite.expiresAt");
  it.todo("invite.url có dạng https://kinetiq.rikkaus.capital/moi#<43 ký tự base64url>, invite.expiresAt sau 24 giờ");
  it.todo("tài khoản mới không có dòng account credential; đăng nhập bằng mật khẩu bất kỳ trả 401 INVALID_CREDENTIALS");
  it.todo("biên: name \"  Nguyễn Minh Khôi  \" lưu thành \"Nguyễn Minh Khôi\"; email \"Khoi.Nguyen@Kinetiq.Local\" lưu thành \"khoi.nguyen@kinetiq.local\"");
  it.todo("biên: name đúng 80 ký tự được nhận; 81 ký tự trả 400 VALIDATION_FAILED");
  it.todo("lỗi: email trùng khác hoa thường \"LAN.TRAN@kinetiq.local\" thì 409 EMAIL_TAKEN \"Email này đã có tài khoản trong gia đình.\", không tạo thêm tài khoản");
  it.todo("lỗi: gửi kèm role \"admin\" hoặc password \"MatKhau2026x\" thì 400 VALIDATION_FAILED, không tạo tài khoản");
  it.todo("lỗi: thiếu name, name toàn khoảng trắng, email sai định dạng \"lan.tran@\" thì 400 VALIDATION_FAILED");
  it.todo("lỗi: member gọi thì 403 FORBIDDEN, không tạo tài khoản");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
});

describe("POST /api/admin/users/:id/invite", () => {
  it.todo("Admin cấp link mới cho Lan thì 201 { user, invite }; link cũ chưa dùng mở ra nhận 410 INVITE_INVALID");
  it.todo("mọi phiên của Lan bị thu hồi (bearer cũ nhận 401); passkey của Lan giữ nguyên");
  it.todo("tài khoản cũ có mật khẩu: dòng account credential bị xoá, mustChangePassword về false");
  it.todo("lỗi: mã không tồn tại thì 404 MEMBER_NOT_FOUND \"Không tìm thấy thành viên này trong gia đình.\"");
  it.todo("lỗi: mã của Admin thì 400 CANNOT_INVITE_ADMIN, phiên của Admin không bị thu hồi");
  it.todo("lỗi: member gọi thì 403 FORBIDDEN; không có phiên thì 401 UNAUTHENTICATED");
});
