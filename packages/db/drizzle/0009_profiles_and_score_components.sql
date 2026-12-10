-- Hồ sơ cho công thức điểm và thành phần điểm lúc tính.
-- `profiles`: mỗi người một dòng (năm sinh, giới tính, nền nhu cầu ngủ). Năm sinh chặn trên bằng năm
-- hiện tại giờ Asia/Ho_Chi_Minh; giá trị này chỉ tăng nên dòng đã ghi không bao giờ thành sai ràng buộc.
-- `scores.components`: thành phần, trọng số và cờ chất lượng ghi cùng lúc với điểm, để lời giải thích
-- luôn khớp điểm đã lưu. Dòng cũ nhận `{}`.
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"birth_year" integer,
	"sex" text DEFAULT 'unspecified' NOT NULL,
	"sleep_need_base_min" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_birth_year_check" CHECK ("profiles"."birth_year" between 1900 and extract(year from (now() at time zone 'Asia/Ho_Chi_Minh'))::int),
	CONSTRAINT "profiles_sex_check" CHECK ("profiles"."sex" in ('male', 'female', 'unspecified')),
	CONSTRAINT "profiles_sleep_need_base_min_check" CHECK ("profiles"."sleep_need_base_min" between 390 and 570)
);
--> statement-breakpoint
ALTER TABLE "scores" ADD COLUMN "components" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- RLS theo đúng mẫu 0003: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia
-- đình); ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin. Không có policy riêng cho
-- kinetiq_scheduler (lịch không đọc hồ sơ).
DO $$
DECLARE
  t text := 'profiles';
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
