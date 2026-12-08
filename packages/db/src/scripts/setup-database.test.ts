import { describe, it } from "vitest";

describe("db:setup: role và database theo luồng", () => {
  it.todo("tạo role kinetiq_owner và kinetiq_app với rolbypassrls = false, rolsuper = false");
  it.todo("tạo database kinetiq_be_auth khi chưa có, chủ sở hữu là kinetiq_owner");
  it.todo("chạy lại lần hai không lỗi: cập nhật mật khẩu role, giữ dữ liệu database đã có");
  it.todo("kinetiq_app có SELECT/INSERT/UPDATE/DELETE trên bảng migration tạo sau đó (default privileges)");
  it.todo("lỗi: kinetiq_app không tạo được bảng trong schema public và không vào được database khác của luồng khác");
  it.todo("mật khẩu có dấu nháy đơn, ví dụ \"ab'c\", vẫn đặt đúng nhờ format(%L)");
  it.todo("lỗi: thiếu KINETIQ_DATABASE_ADMIN_URL, KINETIQ_DATABASE_OWNER_URL hoặc mật khẩu role thì dừng và chỉ tới .env.example");
  it.todo("lỗi: từ chối tên database có chữ hoa, dấu gạch ngang hoặc ký tự lạ, ví dụ \"kinetiq-be\"");
});
