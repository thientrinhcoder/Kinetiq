-- Trường Garmin còn lại cho các màn Chỉ số (danh mục dữ liệu mục 3–9):
-- * cột mới của `daily_metrics` (sinh hoạt, stress và Body Battery của Garmin, nhịp thở ban ngày, nhịp nghỉ
--   7 ngày, HRV của Garmin, SpO2 ngày, nhu cầu ngủ và nhịp sinh học), của `sleeps` (nhịp tim, nhịp thở, SpO2,
--   stress khi ngủ, tỷ lệ giai đoạn) và `source_hr_profiles.training_method`;
-- * năm bảng mới: `day_series` (chuỗi trong ngày dạng mảng jsonb `[[phút, giá trị|null], …]`),
--   `activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days`.
-- Mọi cột mới cho phép null: thiếu dữ liệu là null, không bao giờ 0. Không có cột toạ độ hay địa danh.
-- Bảng mới có `user_id`, khoá ngoại ghép tới `raw_payloads (user_id, id)` và RLS ENABLE + FORCE với bốn
-- policy theo đúng mẫu 0003. Lùi lại: drop năm bảng mới và các cột vừa thêm (không đụng dữ liệu cũ).
CREATE TABLE "activity_details" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"source_activity_id" text NOT NULL,
	"raw_payload_id" uuid,
	"start_at" timestamp with time zone NOT NULL,
	"detail_fetched" boolean DEFAULT false NOT NULL,
	"is_pr" boolean,
	"lap_count" integer,
	"moving_seconds" real,
	"elapsed_seconds" real,
	"speed_avg_mps" real,
	"speed_max_mps" real,
	"gap_mps" real,
	"hr_min_bpm" integer,
	"power_avg_w" real,
	"power_max_w" real,
	"power_norm_w" real,
	"power_zone_1_seconds" real,
	"power_zone_2_seconds" real,
	"power_zone_3_seconds" real,
	"power_zone_4_seconds" real,
	"power_zone_5_seconds" real,
	"cadence_avg_spm" real,
	"cadence_max_spm" real,
	"ground_contact_ms" real,
	"vertical_oscillation_cm" real,
	"vertical_ratio_pct" real,
	"stride_length_cm" real,
	"elevation_gain_m" real,
	"elevation_loss_m" real,
	"elevation_min_m" real,
	"elevation_max_m" real,
	"te_aerobic" real,
	"te_anaerobic" real,
	"te_label" text,
	"vendor_load" real,
	"kcal" real,
	"kcal_bmr" real,
	"intensity_minutes_moderate" integer,
	"intensity_minutes_vigorous" integer,
	"body_battery_delta" integer,
	"water_loss_ml" real,
	"stamina_begin_pct" real,
	"stamina_end_pct" real,
	"stamina_min_pct" real,
	"impact_load" real,
	"temp_avg_c" real,
	"temp_min_c" real,
	"temp_max_c" real,
	"recovery_hr_bpm" integer,
	"rpe" integer,
	"feel" integer,
	"compliance_pct" real,
	"total_sets" integer,
	"total_reps" integer,
	"splits" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"best_splits" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"strength_sets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_details_natural_key" UNIQUE("user_id","source","source_activity_id"),
	CONSTRAINT "activity_details_source_check" CHECK ("activity_details"."source" in ('garmin')),
	CONSTRAINT "activity_details_lists_check" CHECK (jsonb_typeof("activity_details"."splits") = 'array' and jsonb_typeof("activity_details"."best_splits") = 'array' and jsonb_typeof("activity_details"."strength_sets") = 'array')
);
--> statement-breakpoint
CREATE TABLE "body_measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"measure_date" date NOT NULL,
	"raw_payload_id" uuid,
	"measured_at" timestamp with time zone,
	"weight_kg" real,
	"bmi" real,
	"body_fat_pct" real,
	"body_water_pct" real,
	"bone_mass_kg" real,
	"muscle_mass_kg" real,
	"visceral_fat" real,
	"metabolic_age" integer,
	"physique_rating" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "body_measurements_natural_key" UNIQUE("user_id","source","measure_date"),
	CONSTRAINT "body_measurements_source_check" CHECK ("body_measurements"."source" in ('garmin')),
	CONSTRAINT "body_measurements_weight_check" CHECK ("body_measurements"."weight_kg" is null or "body_measurements"."weight_kg" > 0)
);
--> statement-breakpoint
CREATE TABLE "cycle_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"cycle_date" date NOT NULL,
	"raw_payload_id" uuid,
	"phase" text,
	"day_in_cycle" integer NOT NULL,
	"cycle_start" date NOT NULL,
	"predicted" boolean,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cycle_days_natural_key" UNIQUE("user_id","source","cycle_date"),
	CONSTRAINT "cycle_days_source_check" CHECK ("cycle_days"."source" in ('garmin')),
	CONSTRAINT "cycle_days_phase_check" CHECK ("cycle_days"."phase" in ('menstrual', 'follicular', 'ovulation', 'luteal')),
	CONSTRAINT "cycle_days_day_in_cycle_check" CHECK ("cycle_days"."day_in_cycle" >= 1),
	CONSTRAINT "cycle_days_start_check" CHECK ("cycle_days"."cycle_start" <= "cycle_days"."cycle_date")
);
--> statement-breakpoint
CREATE TABLE "day_series" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"metric_date" date NOT NULL,
	"kind" text NOT NULL,
	"raw_payload_id" uuid,
	"points" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "day_series_natural_key" UNIQUE("user_id","source","metric_date","kind"),
	CONSTRAINT "day_series_source_check" CHECK ("day_series"."source" in ('garmin')),
	CONSTRAINT "day_series_kind_check" CHECK ("day_series"."kind" in ('hrv', 'body_battery', 'spo2', 'hr_abnormal')),
	CONSTRAINT "day_series_points_check" CHECK (jsonb_typeof("day_series"."points") = 'array')
);
--> statement-breakpoint
CREATE TABLE "fitness_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"metric_date" date NOT NULL,
	"raw_payload_id" uuid,
	"vo2max" real,
	"vo2max_cycling" real,
	"fitness_age" real,
	"fitness_age_previous" real,
	"chronological_age" integer,
	"fitness_age_bmi" real,
	"fitness_age_rhr_bpm" integer,
	"vigorous_days_avg" real,
	"vigorous_minutes_avg" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fitness_metrics_natural_key" UNIQUE("user_id","source","metric_date"),
	CONSTRAINT "fitness_metrics_source_check" CHECK ("fitness_metrics"."source" in ('garmin'))
);
--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "steps_goal" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "distance_m" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "floors_up" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "floors_down" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "kcal_active" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "kcal_resting" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "kcal_total" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "intensity_minutes_goal" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "water_ml" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "water_goal_ml" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_max" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_rest_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_low_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_medium_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_high_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_activity_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_uncategorized_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "stress_qualifier" text;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "body_battery_charged" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "body_battery_drained" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "body_battery_events" jsonb;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "resp_avg_brpm" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "resp_min_brpm" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "resp_max_brpm" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "resting_hr_7d_bpm" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "abnormal_hr_threshold_bpm" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "hrv_night_5min_high_ms" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "hrv_weekly_avg_ms" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "hrv_baseline_low_upper_ms" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "hrv_baseline_balanced_low_ms" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "hrv_baseline_balanced_upper_ms" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "hrv_status" text;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "spo2_avg_pct" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "spo2_min_pct" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "spo2_latest_pct" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "spo2_sleep_avg_pct" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "spo2_avg_7d_pct" real;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "sleep_need_baseline_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "sleep_need_actual_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "sleep_need_next_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "bedtime_window_start_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "bedtime_window_end_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "circadian_window_start_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "circadian_window_midpoint_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "circadian_window_end_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "circadian_last_midpoint_min" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "circadian_status" text;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "unmeasurable_seconds" integer;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "avg_hr_bpm" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "min_respiration_brpm" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "max_respiration_brpm" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "min_spo2_pct" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "max_spo2_pct" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "spo2_avg_hr_bpm" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "avg_stress" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "deep_pct" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "light_pct" real;--> statement-breakpoint
ALTER TABLE "sleeps" ADD COLUMN "rem_pct" real;--> statement-breakpoint
ALTER TABLE "source_hr_profiles" ADD COLUMN "training_method" text;--> statement-breakpoint
ALTER TABLE "activity_details" ADD CONSTRAINT "activity_details_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_details" ADD CONSTRAINT "activity_details_activity_fk" FOREIGN KEY ("user_id","source","source_activity_id") REFERENCES "public"."activities"("user_id","source","source_activity_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_details" ADD CONSTRAINT "activity_details_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_days" ADD CONSTRAINT "cycle_days_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_days" ADD CONSTRAINT "cycle_days_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_series" ADD CONSTRAINT "day_series_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_series" ADD CONSTRAINT "day_series_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fitness_metrics" ADD CONSTRAINT "fitness_metrics_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fitness_metrics" ADD CONSTRAINT "fitness_metrics_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- RLS theo đúng mẫu 0003: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia đình);
-- ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin. Không có policy riêng cho
-- kinetiq_scheduler (lịch không đọc các bảng này).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'day_series', 'activity_details', 'fitness_metrics', 'body_measurements', 'cycle_days'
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
