-- Chuẩn hoá thêm từ bản thô Garmin đã có: thời gian theo mức stress của ngày (`daily_metrics.stress_*`),
-- Training Load của từng buổi (`activities.training_load`) và bảng `daily_vo2max` (VO2 max theo ngày Garmin
-- cập nhật). Cột mới cho phép null: ngày hay buổi chưa nạp lại thì null, không gán 0.
CREATE TABLE "daily_vo2max" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"metric_date" date NOT NULL,
	"raw_payload_id" uuid,
	"vo2max_precise" real,
	"vo2max_value" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_vo2max_natural_key" UNIQUE("user_id","source","metric_date"),
	CONSTRAINT "daily_vo2max_source_check" CHECK ("daily_vo2max"."source" in ('garmin')),
	CONSTRAINT "daily_vo2max_precise_check" CHECK ("daily_vo2max"."vo2max_precise" is null or "daily_vo2max"."vo2max_precise" > 0),
	CONSTRAINT "daily_vo2max_value_check" CHECK ("daily_vo2max"."vo2max_value" is null or "daily_vo2max"."vo2max_value" > 0),
	CONSTRAINT "daily_vo2max_has_value_check" CHECK ("daily_vo2max"."vo2max_precise" is not null or "daily_vo2max"."vo2max_value" is not null)
);
--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "training_load" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_max_level" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_rest_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_low_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_medium_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_high_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_activity_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_uncategorized_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_qualifier" text;--> statement-breakpoint
ALTER TABLE "daily_vo2max" ADD CONSTRAINT "daily_vo2max_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_vo2max" ADD CONSTRAINT "daily_vo2max_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_training_load_check" CHECK ("activities"."training_load" is null or "activities"."training_load" >= 0);--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_stress_max_level_check" CHECK ("daily_metrics"."stress_max_level" is null or "daily_metrics"."stress_max_level" between 0 and 100);--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_stress_seconds_check" CHECK (("daily_metrics"."stress_rest_seconds" is null or "daily_metrics"."stress_rest_seconds" >= 0) and ("daily_metrics"."stress_low_seconds" is null or "daily_metrics"."stress_low_seconds" >= 0) and ("daily_metrics"."stress_medium_seconds" is null or "daily_metrics"."stress_medium_seconds" >= 0) and ("daily_metrics"."stress_high_seconds" is null or "daily_metrics"."stress_high_seconds" >= 0) and ("daily_metrics"."stress_activity_seconds" is null or "daily_metrics"."stress_activity_seconds" >= 0) and ("daily_metrics"."stress_uncategorized_seconds" is null or "daily_metrics"."stress_uncategorized_seconds" >= 0));
--> statement-breakpoint
-- VO2 max theo ngày: dữ liệu cá nhân nên RLS theo đúng mẫu 0010 (đọc: chủ dòng hoặc admin, tức chủ gia
-- đình; ghi: chỉ chủ dòng, kể cả admin). Không có policy riêng cho kinetiq_scheduler. Ba nhóm cột mới của
-- `daily_metrics` và `activities` nằm trong policy theo dòng đã có nên không cần policy thêm.
DO $$
DECLARE
  t text := 'daily_vo2max';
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
