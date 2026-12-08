import { describe, it } from "vitest";

describe("readSeedAdminEnv", () => {
  it.todo("đọc KINETIQ_SEED_ADMIN_EMAIL, KINETIQ_SEED_ADMIN_NAME, KINETIQ_SEED_ADMIN_PASSWORD; email chuyển chữ thường");
  it.todo("biên: tên có dấu \"Nguyễn Minh Anh\" và khoảng trắng hai đầu được trim");
  it.todo("lỗi: thiếu biến hoặc email sai định dạng thì ném lỗi liệt kê tên biến, chỉ tới apps/api/.env.example");
  it.todo("lỗi: mật khẩu yếu \"matkhau12\" thì ném lỗi với lời quy tắc 4, thông báo không chứa giá trị mật khẩu");
});

describe("seedAdmin", () => {
  it.todo("database chưa có admin thì tạo người dùng role admin, mustChangePassword false, đăng nhập được bằng mật khẩu đã seed");
  it.todo("lỗi: đã có tài khoản admin thì ném AdminAlreadyExistsError, không tạo thêm");
  it.todo("lỗi: email đã là member thì Better Auth từ chối, không đổi vai trò của người đó");
  it.todo("song song: hai lần seed cùng lúc chỉ tạo đúng một admin (khoá tư vấn Postgres)");
  it.todo("log thành công chỉ có email và id, không có mật khẩu");
});
