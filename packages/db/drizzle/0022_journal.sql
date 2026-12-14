-- Nhật ký hằng ngày: `journal_items` (danh mục mục nhật ký của từng người: mục có sẵn có `key` cố định, mục riêng
-- `key` null), `journal_days` (một ngày giờ Asia/Ho_Chi_Minh đã ghi hoặc bị bỏ qua) và `journal_entries` (mục đã
-- ghi của ngày, có dòng nghĩa là "có"). Khoá ngoại ghép (user_id, …) giữ entry chỉ trỏ tới ngày và mục của chính
-- người đó. `notification_prefs` thêm giờ nhắc nhật ký (mặc định 22:00) và cờ tự hiện form (mặc định bật).
-- RLS ENABLE + FORCE với bốn policy như 0014 cho cả ba bảng. Bảng mới, nên không có dữ liệu cũ cần chuyển.
-- Lùi lại: DROP TABLE "journal_entries", "journal_days", "journal_items" (theo thứ tự đó, policy đi theo bảng);
-- ALTER TABLE "notification_prefs" DROP COLUMN "journal_reminder_time", DROP COLUMN "journal_auto_prompt";
-- xoá dòng 0022 trong drizzle.__drizzle_migrations.
CREATE TABLE "journal_days" (
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_days_pkey" PRIMARY KEY("user_id","date"),
	CONSTRAINT "journal_days_status_check" CHECK ("journal_days"."status" in ('filled', 'skipped'))
);
--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"item_id" uuid NOT NULL,
	"amount" numeric(10, 2),
	"unit" text,
	"value" smallint,
	"text" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_entries_pkey" PRIMARY KEY("user_id","date","item_id"),
	CONSTRAINT "journal_entries_amount_check" CHECK ("journal_entries"."amount" > 0 and "journal_entries"."amount" <= 100000),
	CONSTRAINT "journal_entries_unit_check" CHECK ("journal_entries"."unit" in ('mg', 'g', 'mcg', 'IU', 'ml', 'vien', 'goi', 'tach', 'kcal')),
	CONSTRAINT "journal_entries_value_check" CHECK ("journal_entries"."value" between 1 and 5),
	CONSTRAINT "journal_entries_text_check" CHECK (char_length("journal_entries"."text") between 1 and 500)
);
--> statement-breakpoint
CREATE TABLE "journal_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"key" text,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"kind" text NOT NULL,
	"default_amount" numeric(10, 2),
	"unit" text,
	"enabled" boolean DEFAULT true NOT NULL,
	"is_private" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_items_user_key" UNIQUE("user_id","key"),
	CONSTRAINT "journal_items_user_id_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "journal_items_category_check" CHECK ("journal_items"."category" in ('supplement', 'activity', 'tracking')),
	CONSTRAINT "journal_items_kind_check" CHECK ("journal_items"."kind" in ('check', 'dose', 'quantity', 'scale', 'note')),
	CONSTRAINT "journal_items_unit_check" CHECK ("journal_items"."unit" in ('mg', 'g', 'mcg', 'IU', 'ml', 'vien', 'goi', 'tach', 'kcal')),
	CONSTRAINT "journal_items_name_check" CHECK (char_length(btrim("journal_items"."name")) between 1 and 40),
	CONSTRAINT "journal_items_default_amount_check" CHECK ("journal_items"."default_amount" > 0 and "journal_items"."default_amount" <= 100000),
	CONSTRAINT "journal_items_kind_amount_check" CHECK ("journal_items"."kind" in ('dose', 'quantity') or ("journal_items"."default_amount" is null and "journal_items"."unit" is null)),
	CONSTRAINT "journal_items_preset_archive_check" CHECK ("journal_items"."key" is null or "journal_items"."archived_at" is null)
);
--> statement-breakpoint
ALTER TABLE "notification_prefs" ADD COLUMN "journal_reminder_time" time DEFAULT '22:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_prefs" ADD COLUMN "journal_auto_prompt" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "journal_days" ADD CONSTRAINT "journal_days_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_day_fk" FOREIGN KEY ("user_id","date") REFERENCES "public"."journal_days"("user_id","date") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_item_fk" FOREIGN KEY ("user_id","item_id") REFERENCES "public"."journal_items"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_items" ADD CONSTRAINT "journal_items_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "journal_entries_user_item_date_idx" ON "journal_entries" USING btree ("user_id","item_id","date");--> statement-breakpoint
-- RLS theo đúng mẫu 0014: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia đình);
-- ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin. Không có policy riêng cho
-- kinetiq_scheduler (lịch không đọc nhật ký).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['journal_items', 'journal_days', 'journal_entries'] LOOP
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
