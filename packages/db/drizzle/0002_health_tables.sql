CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"source_activity_id" text NOT NULL,
	"raw_payload_id" uuid,
	"activity_type" text NOT NULL,
	"name" text,
	"start_at" timestamp with time zone NOT NULL,
	"duration_seconds" real NOT NULL,
	"distance_m" real,
	"avg_hr_bpm" integer,
	"max_hr_bpm" integer,
	"hr_zone_1_seconds" real,
	"hr_zone_2_seconds" real,
	"hr_zone_3_seconds" real,
	"hr_zone_4_seconds" real,
	"hr_zone_5_seconds" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activities_natural_key" UNIQUE("user_id","source","source_activity_id"),
	CONSTRAINT "activities_source_check" CHECK ("activities"."source" in ('garmin')),
	CONSTRAINT "activities_duration_check" CHECK ("activities"."duration_seconds" >= 0)
);
--> statement-breakpoint
CREATE TABLE "daily_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"metric_date" date NOT NULL,
	"raw_payload_id" uuid,
	"hrv_night_avg_ms" real,
	"resting_hr_bpm" integer,
	"min_hr_bpm" integer,
	"max_hr_bpm" integer,
	"steps" integer,
	"intensity_minutes_moderate" integer,
	"intensity_minutes_vigorous" integer,
	"stress_avg" integer,
	"body_battery_max" integer,
	"body_battery_min" integer,
	"body_battery_latest" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_metrics_natural_key" UNIQUE("user_id","source","metric_date"),
	CONSTRAINT "daily_metrics_source_check" CHECK ("daily_metrics"."source" in ('garmin'))
);
--> statement-breakpoint
CREATE TABLE "hr_samples" (
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"ts" timestamp with time zone NOT NULL,
	"bpm" integer NOT NULL,
	"raw_payload_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hr_samples_pkey" PRIMARY KEY("user_id","source","ts"),
	CONSTRAINT "hr_samples_source_check" CHECK ("hr_samples"."source" in ('garmin')),
	CONSTRAINT "hr_samples_bpm_check" CHECK ("hr_samples"."bpm" > 0)
);
--> statement-breakpoint
CREATE TABLE "notification_prefs" (
	"user_id" text PRIMARY KEY NOT NULL,
	"morning_time" time DEFAULT '06:30' NOT NULL,
	"telegram_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raw_payloads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"endpoint" text NOT NULL,
	"window_start" date NOT NULL,
	"window_end" date NOT NULL,
	"payload" jsonb NOT NULL,
	"payload_hash" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "raw_payloads_natural_key" UNIQUE("user_id","source","endpoint","window_start"),
	CONSTRAINT "raw_payloads_user_id_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "raw_payloads_source_check" CHECK ("raw_payloads"."source" in ('garmin')),
	CONSTRAINT "raw_payloads_window_check" CHECK ("raw_payloads"."window_end" >= "raw_payloads"."window_start")
);
--> statement-breakpoint
CREATE TABLE "scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"score_date" date NOT NULL,
	"kind" text NOT NULL,
	"value" numeric NOT NULL,
	"algo_version" text NOT NULL,
	"confidence" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scores_natural_key" UNIQUE("user_id","score_date","kind","algo_version"),
	CONSTRAINT "scores_kind_check" CHECK ("scores"."kind" in ('recovery', 'sleep', 'strain')),
	CONSTRAINT "scores_confidence_check" CHECK ("scores"."confidence" in ('provisional', 'full')),
	CONSTRAINT "scores_value_range_check" CHECK ("scores"."value" >= 0 and "scores"."value" <= case when "scores"."kind" = 'strain' then 21 else 100 end)
);
--> statement-breakpoint
CREATE TABLE "sleeps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"sleep_date" date NOT NULL,
	"raw_payload_id" uuid,
	"sleep_start" timestamp with time zone NOT NULL,
	"sleep_end" timestamp with time zone NOT NULL,
	"asleep_seconds" integer NOT NULL,
	"deep_seconds" integer,
	"light_seconds" integer,
	"rem_seconds" integer,
	"awake_seconds" integer,
	"awake_count" integer,
	"avg_respiration_brpm" real,
	"avg_spo2_pct" real,
	"nap_seconds" integer,
	"vendor_score" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sleeps_natural_key" UNIQUE("user_id","source","sleep_date"),
	CONSTRAINT "sleeps_source_check" CHECK ("sleeps"."source" in ('garmin')),
	CONSTRAINT "sleeps_window_check" CHECK ("sleeps"."sleep_end" > "sleeps"."sleep_start"),
	CONSTRAINT "sleeps_asleep_seconds_check" CHECK ("sleeps"."asleep_seconds" >= 0)
);
--> statement-breakpoint
CREATE TABLE "source_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"status" text DEFAULT 'unverified' NOT NULL,
	"encrypted_key" "bytea" NOT NULL,
	"key_iv" "bytea" NOT NULL,
	"last_checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "source_connections_user_source_key" UNIQUE("user_id","source"),
	CONSTRAINT "source_connections_source_check" CHECK ("source_connections"."source" in ('garmin')),
	CONSTRAINT "source_connections_status_check" CHECK ("source_connections"."status" in ('unverified', 'active', 'invalid'))
);
--> statement-breakpoint
CREATE TABLE "sync_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"trigger" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_runs_source_check" CHECK ("sync_runs"."source" in ('garmin')),
	CONSTRAINT "sync_runs_trigger_check" CHECK ("sync_runs"."trigger" in ('schedule', 'manual', 'morning')),
	CONSTRAINT "sync_runs_status_check" CHECK ("sync_runs"."status" in ('queued', 'running', 'succeeded', 'failed')),
	CONSTRAINT "sync_runs_finished_after_started_check" CHECK ("sync_runs"."finished_at" is null or "sync_runs"."started_at" is null or "sync_runs"."finished_at" >= "sync_runs"."started_at")
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_samples" ADD CONSTRAINT "hr_samples_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_samples" ADD CONSTRAINT "hr_samples_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_prefs" ADD CONSTRAINT "notification_prefs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw_payloads" ADD CONSTRAINT "raw_payloads_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scores" ADD CONSTRAINT "scores_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sleeps" ADD CONSTRAINT "sleeps_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sleeps" ADD CONSTRAINT "sleeps_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_connections" ADD CONSTRAINT "source_connections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD CONSTRAINT "sync_runs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_user_start_idx" ON "activities" USING btree ("user_id","start_at");--> statement-breakpoint
CREATE INDEX "sync_runs_user_requested_idx" ON "sync_runs" USING btree ("user_id","requested_at" DESC NULLS LAST);