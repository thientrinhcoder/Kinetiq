import { describe, it } from "vitest";

describe("GET /api/admin/users", () => {
  it.todo("Admin gọi thì 200 { users } gồm cả Admin, mỗi phần tử có id, email, name, role, mustChangePassword, createdAt ISO 8601");
  it.todo("thứ tự: Admin \"Nguyễn Minh Anh\" đứng đầu, rồi \"Trần Thị Lan\" tạo 07/12/2026 08:30, rồi \"Nguyễn Minh Khôi\" tạo 07/12/2026 09:15");
  it.todo("người vừa tạo qua POST /api/admin/users hiện ngay trong danh sách với mustChangePassword true");
  it.todo("biên: gia đình chỉ có Admin thì users có đúng một phần tử role admin");
  it.todo("lỗi: member gọi thì 403 FORBIDDEN \"Bạn không có quyền thực hiện thao tác này.\"");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
  it.todo("lỗi: Admin đang dùng mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED");
});

describe("POST /api/admin/users", () => {
  it.todo("Admin gửi { name: \"Trần Thị Lan\", email: \"lan.tran@kinetiq.local\", temporaryPassword } thì 201 { user } với role member, mustChangePassword true");
  it.todo("người được tạo đăng nhập bằng mật khẩu tạm được 200, GET /api/me trả mustChangePassword true, route khác trả 403 PASSWORD_CHANGE_REQUIRED");
  it.todo("biên: name \"  Nguyễn Minh Khôi  \" lưu thành \"Nguyễn Minh Khôi\"; email \"Khoi.Nguyen@Kinetiq.Local\" lưu thành \"khoi.nguyen@kinetiq.local\"");
  it.todo("biên: name đúng 80 ký tự được nhận; 81 ký tự trả 400 VALIDATION_FAILED");
  it.todo("lỗi: email trùng khác hoa thường \"LAN.TRAN@kinetiq.local\" thì 409 EMAIL_TAKEN \"Email này đã có tài khoản trong gia đình.\", không tạo thêm tài khoản");
  it.todo("lỗi: temporaryPassword \"matkhau12\" (9 ký tự) hoặc \"abcdefghij\" (không có số) thì 400 WEAK_PASSWORD");
  it.todo("lỗi: gửi kèm role \"admin\" thì 400 VALIDATION_FAILED, details nêu trường role, không tạo tài khoản");
  it.todo("lỗi: thiếu name, name toàn khoảng trắng, email sai định dạng \"lan.tran@\" thì 400 VALIDATION_FAILED");
  it.todo("lỗi: member gọi thì 403 FORBIDDEN, không tạo tài khoản");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
});

describe("POST /api/admin/users/reset-password", () => {
  it.todo("Admin gửi { email: \"lan.tran@kinetiq.local\", temporaryPassword: \"MatKhauTam2026\" } thì 204");
  it.todo("sau khi đặt lại: phiên cũ của thành viên nhận 401, đăng nhập bằng mật khẩu tạm được 200 và mọi route trừ /api/me trả 403 PASSWORD_CHANGE_REQUIRED");
  it.todo("lỗi: member gọi thì 403 FORBIDDEN");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
  it.todo("lỗi: email không có tài khoản thì 404 MEMBER_NOT_FOUND \"Không tìm thấy thành viên có email này trong gia đình.\"");
  it.todo("lỗi: Admin đặt lại cho chính email của mình thì 400 CANNOT_RESET_OWN_PASSWORD");
  it.todo("lỗi: temporaryPassword yếu thì 400 WEAK_PASSWORD; email sai định dạng thì 400 VALIDATION_FAILED");
});
