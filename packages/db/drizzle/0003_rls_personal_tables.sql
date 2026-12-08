-- RLS cho chín bảng cá nhân. Ngữ cảnh người dùng đến từ hai GUC cấp transaction mà withUserContext
-- đặt bằng set_config(…, true): app.user_id và app.role. Thiếu ngữ cảnh thì hai hàm dưới trả null,
-- mọi so sánh ra null, nên truy vấn nhận 0 dòng và mọi lệnh ghi bị chặn.
-- nullif cần thiết: sau lần đặt đầu tiên trên một kết nối, current_setting(…, true) trả chuỗi rỗng
-- chứ không trả null.
CREATE FUNCTION "public"."app_user_id"() RETURNS text
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '') $$;
--> statement-breakpoint
CREATE FUNCTION "public"."app_role"() RETURNS text
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.role', true), '') $$;
--> statement-breakpoint
-- Với từng bảng: ENABLE và FORCE (kinetiq_owner cũng không vượt), bốn policy áp cho mọi role.
-- Đọc: dòng của chính mình, hoặc mọi dòng khi app.role = 'admin'.
-- Ghi (insert, update, delete): chỉ dòng của chính mình, kể cả admin.
-- Khoá ngoại ghép (user_id, raw_payload_id) → raw_payloads và cascade từ "user" vẫn chạy vì Postgres
-- kiểm ràng buộc tham chiếu bằng quyền chủ bảng và không áp FORCE RLS cho bước đó.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'source_connections', 'sync_runs', 'raw_payloads', 'daily_metrics', 'sleeps',
    'hr_samples', 'activities', 'scores', 'notification_prefs'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT USING (user_id = app_user_id() OR app_role() = %L)',
      t || '_select', t, 'admin');
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT WITH CHECK (user_id = app_user_id())',
      t || '_insert', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR UPDATE USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())',
      t || '_update', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR DELETE USING (user_id = app_user_id())',
      t || '_delete', t);
  END LOOP;
END
$$;
