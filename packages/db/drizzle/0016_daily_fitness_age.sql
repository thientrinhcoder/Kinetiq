CREATE TABLE "daily_fitness_age" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"metric_date" date NOT NULL,
	"raw_payload_id" uuid,
	"fitness_age" real NOT NULL,
	"chronological_age" integer NOT NULL,
	"previous_fitness_age" real,
	"source_updated_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_fitness_age_natural_key" UNIQUE("user_id","source","metric_date"),
	CONSTRAINT "daily_fitness_age_source_check" CHECK ("daily_fitness_age"."source" in ('garmin')),
	CONSTRAINT "daily_fitness_age_fitness_age_check" CHECK ("daily_fitness_age"."fitness_age" > 0 and "daily_fitness_age"."fitness_age" <= 120),
	CONSTRAINT "daily_fitness_age_chronological_age_check" CHECK ("daily_fitness_age"."chronological_age" between 1 and 120),
	CONSTRAINT "daily_fitness_age_previous_check" CHECK ("daily_fitness_age"."previous_fitness_age" is null or ("daily_fitness_age"."previous_fitness_age" > 0 and "daily_fitness_age"."previous_fitness_age" <= 120))
);
--> statement-breakpoint
ALTER TABLE "daily_fitness_age" ADD CONSTRAINT "daily_fitness_age_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_fitness_age" ADD CONSTRAINT "daily_fitness_age_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Tuổi thể lực theo ngày kéo: dữ liệu cá nhân nên RLS theo đúng mẫu 0010 (đọc: chủ dòng hoặc admin, tức chủ
-- gia đình; ghi: chỉ chủ dòng, kể cả admin). Không có policy riêng cho kinetiq_scheduler.
DO $$
DECLARE
  t text := 'daily_fitness_age';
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
