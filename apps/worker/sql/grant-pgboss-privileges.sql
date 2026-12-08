-- Quyền của kinetiq_app trên schema pgboss (hàng đợi pg-boss): chỉ dùng schema, DML trên bảng và gọi
-- hàm; không CREATE, không TRUNCATE, không sở hữu đối tượng nào. Chạy bởi
-- `pnpm --filter @kinetiq/worker queue:migrate` bằng kinetiq_owner (chủ schema và mọi bảng của nó),
-- sau khi pg-boss tạo hoặc nâng schema. Chạy lại nhiều lần không lỗi.
REVOKE ALL ON SCHEMA pgboss FROM PUBLIC;
GRANT USAGE ON SCHEMA pgboss TO kinetiq_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA pgboss TO kinetiq_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA pgboss TO kinetiq_app;
-- Hàm của pg-boss là SECURITY INVOKER: chạy với quyền của kinetiq_app nên không mở thêm quyền nào.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA pgboss FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pgboss TO kinetiq_app;

-- Bảng, partition và hàm do bản pg-boss sau này tạo (qua queue:migrate) tự có cùng quyền.
ALTER DEFAULT PRIVILEGES FOR ROLE kinetiq_owner IN SCHEMA pgboss
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO kinetiq_app;
ALTER DEFAULT PRIVILEGES FOR ROLE kinetiq_owner IN SCHEMA pgboss
  GRANT USAGE, SELECT ON SEQUENCES TO kinetiq_app;
ALTER DEFAULT PRIVILEGES FOR ROLE kinetiq_owner IN SCHEMA pgboss
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE kinetiq_owner IN SCHEMA pgboss
  GRANT EXECUTE ON FUNCTIONS TO kinetiq_app;
