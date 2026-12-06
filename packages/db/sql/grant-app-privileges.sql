-- Quyền của kinetiq_app trong database hiện tại: kết nối, dùng schema public và chỉ DML trên
-- bảng do kinetiq_owner tạo (kể cả bảng tạo sau này qua migration).
-- Chạy bởi `pnpm --filter @kinetiq/db db:setup` (kết nối vào database đích bằng superuser)
-- cho database `kinetiq` hoặc database riêng của từng luồng dev. Chạy lại nhiều lần không lỗi.
DO $$
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('GRANT CONNECT, TEMPORARY ON DATABASE %I TO kinetiq_app', current_database());
END
$$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO kinetiq_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO kinetiq_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO kinetiq_app;

ALTER DEFAULT PRIVILEGES FOR ROLE kinetiq_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO kinetiq_app;
ALTER DEFAULT PRIVILEGES FOR ROLE kinetiq_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO kinetiq_app;
