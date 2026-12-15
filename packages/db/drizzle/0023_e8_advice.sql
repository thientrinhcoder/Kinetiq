-- Lời khuyên theo khung giờ, hồ sơ an toàn và tổng kết tuần: `agent_profiles` (hồ sơ an toàn của trợ lý, mỗi người một
-- dòng: thuốc ảnh hưởng nhịp tim, bệnh nền, chấn thương, thai kỳ), `recommendations` (bản sáng đã sinh, khoá
-- (user_id, date, window), chỉ khung `morning`), `weekly_summaries` (tổng kết tuần, khoá (user_id, week_start), tuần bắt
-- đầu Thứ Hai) và `proactive_alerts` (cảnh báo khuyên đi khám hoặc dấu hiệu ốm, khoá (user_id, date, code)).
-- `notification_prefs` thêm giờ tổng kết tuần (mặc định 21:00, chạy Chủ nhật). Cột `window` là từ khoá SQL: câu lệnh
-- viết tay phải đặt trong ngoặc kép. RLS ENABLE + FORCE với bốn policy như 0022 cho cả bốn bảng. Bảng mới, nên không
-- có dữ liệu cũ cần chuyển.
-- Lùi lại: DROP TABLE "proactive_alerts", "weekly_summaries", "recommendations", "agent_profiles" (policy đi theo bảng);
-- ALTER TABLE "notification_prefs" DROP COLUMN "weekly_summary_time"; xoá dòng 0023 trong drizzle.__drizzle_migrations.
CREATE TABLE "agent_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"hr_medication" text DEFAULT 'none' NOT NULL,
	"conditions" text[] DEFAULT '{}'::text[] NOT NULL,
	"injuries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pregnant" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_profiles_hr_medication_check" CHECK ("agent_profiles"."hr_medication" in ('none', 'beta_blocker', 'other_rate_control', 'unspecified')),
	CONSTRAINT "agent_profiles_conditions_check" CHECK ("agent_profiles"."conditions" <@ array['cardiovascular', 'hypertension', 'diabetes', 'asthma', 'other']::text[] and array_position("agent_profiles"."conditions", null) is null),
	CONSTRAINT "agent_profiles_injuries_check" CHECK (jsonb_typeof("agent_profiles"."injuries") = 'array' and jsonb_array_length("agent_profiles"."injuries") <= 10
        and not jsonb_path_exists("agent_profiles"."injuries", '$[*] ? (!exists(@.area) || !(@.area == "knee" || @.area == "ankle" || @.area == "lower_back" || @.area == "shoulder" || @.area == "wrist" || @.area == "other"))')
        and not jsonb_path_exists("agent_profiles"."injuries", '$[*].note ? (@.type() != "string" && @.type() != "null")')
        and not jsonb_path_exists("agent_profiles"."injuries", '$[*].note ? (@ like_regex "^.{81}" flag "s")'))
);
--> statement-breakpoint
CREATE TABLE "proactive_alerts" (
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"code" text NOT NULL,
	"payload" jsonb NOT NULL,
	"message_text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "proactive_alerts_pkey" PRIMARY KEY("user_id","date","code"),
	CONSTRAINT "proactive_alerts_code_check" CHECK ("proactive_alerts"."code" in ('illness', 'rhr_very_high', 'spo2_low')),
	CONSTRAINT "proactive_alerts_payload_check" CHECK (jsonb_typeof("proactive_alerts"."payload") = 'object'),
	CONSTRAINT "proactive_alerts_message_text_check" CHECK (char_length(btrim("proactive_alerts"."message_text")) > 0)
);
--> statement-breakpoint
CREATE TABLE "recommendations" (
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"window" text DEFAULT 'morning' NOT NULL,
	"source" text NOT NULL,
	"model" text,
	"payload" jsonb NOT NULL,
	"facts" jsonb NOT NULL,
	"algo_version" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recommendations_pkey" PRIMARY KEY("user_id","date","window"),
	CONSTRAINT "recommendations_window_check" CHECK ("recommendations"."window" in ('morning')),
	CONSTRAINT "recommendations_source_check" CHECK ("recommendations"."source" in ('rules', 'llm')),
	CONSTRAINT "recommendations_model_check" CHECK (("recommendations"."source" = 'llm') = ("recommendations"."model" is not null)),
	CONSTRAINT "recommendations_payload_check" CHECK (jsonb_typeof("recommendations"."payload") = 'object'),
	CONSTRAINT "recommendations_facts_check" CHECK (jsonb_typeof("recommendations"."facts") = 'object')
);
--> statement-breakpoint
CREATE TABLE "weekly_summaries" (
	"user_id" text NOT NULL,
	"week_start" date NOT NULL,
	"payload" jsonb NOT NULL,
	"message_text" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_summaries_pkey" PRIMARY KEY("user_id","week_start"),
	CONSTRAINT "weekly_summaries_week_start_check" CHECK (extract(isodow from "weekly_summaries"."week_start") = 1),
	CONSTRAINT "weekly_summaries_payload_check" CHECK (jsonb_typeof("weekly_summaries"."payload") = 'object'),
	CONSTRAINT "weekly_summaries_message_text_check" CHECK (char_length(btrim("weekly_summaries"."message_text")) > 0)
);
--> statement-breakpoint
ALTER TABLE "notification_prefs" ADD COLUMN "weekly_summary_time" time DEFAULT '21:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_profiles" ADD CONSTRAINT "agent_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proactive_alerts" ADD CONSTRAINT "proactive_alerts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_summaries" ADD CONSTRAINT "weekly_summaries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- RLS theo đúng mẫu 0022: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia đình);
-- ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin. Không có policy riêng cho
-- kinetiq_scheduler (worker sinh lời khuyên và tổng kết trong ngữ cảnh của từng người).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['agent_profiles', 'recommendations', 'weekly_summaries', 'proactive_alerts'] LOOP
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
