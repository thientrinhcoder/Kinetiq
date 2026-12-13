-- Bộ đếm lượt đọc phiếu khám bằng Claude: một dòng cho mỗi người mỗi ngày giờ Việt Nam. Không lưu tệp, tên tệp
-- hay kết quả đọc. API tăng `count` bằng một câu lệnh INSERT ... ON CONFLICT nên đúng khi nhiều instance chạy.
CREATE TABLE "lab_extract_usage" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lab_extract_usage_pkey" PRIMARY KEY("user_id","day"),
	CONSTRAINT "lab_extract_usage_count_check" CHECK ("lab_extract_usage"."count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "lab_extract_usage" ADD CONSTRAINT "lab_extract_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- RLS theo đúng mẫu 0015: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia đình);
-- ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin. Không có policy riêng cho kinetiq_scheduler.
DO $$
DECLARE
  t text := 'lab_extract_usage';
BEGIN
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
END
$$;
