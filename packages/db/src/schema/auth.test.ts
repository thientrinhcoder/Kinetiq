import { describe, it } from "vitest";

describe("schema auth: bảng Better Auth và cột riêng của Kinetiq", () => {
  it.todo("tên thuộc tính khớp đủ trường của getAuthTables (lõi + admin + passkey + mustChangePassword)");
  it.todo("user.role mặc định \"member\"; ràng buộc chỉ nhận \"admin\" hoặc \"member\"");
  it.todo("user.mustChangePassword mặc định false, failedLoginCount mặc định 0 và không âm");
  it.todo("biên: lockedUntil và failedLoginWindowStart cho phép null (chưa từng sai, không khoá)");
  it.todo("email là duy nhất: tạo hai người cùng email thì lỗi unique");
  it.todo("xoá user thì xoá theo session, account và passkey của người đó");
  it.todo("passkey.credentialID là duy nhất; account (providerId, accountId) là duy nhất");
  it.todo("mọi cột thời gian là timestamptz, lưu và đọc đúng giờ +07:00");
});

describe("schema auth: login_throttle cho email không có tài khoản", () => {
  it.todo("email là khoá chính; failedLoginCount mặc định 0 và không âm");
  it.todo("biên: failedLoginWindowStart và lockedUntil cho phép null");
  it.todo("kinetiq_app có SELECT, INSERT, UPDATE, DELETE trên login_throttle sau migration");
  it.todo("lỗi: ghi failedLoginCount = -1 bị ràng buộc CHECK từ chối");
});
