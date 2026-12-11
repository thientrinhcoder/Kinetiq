-- Hồ sơ nhịp tim người dùng đặt trên nguồn (Garmin `heart-rate-zones`, bộ `DEFAULT` hoặc bộ chung):
-- HRmax, nhịp nghỉ, LTHR và mốc dưới năm vùng, đầu vào Strain (Spec §6.1) và vùng khuyến nghị (Spec §8).
-- Mỗi người một dòng cho mỗi nguồn, upsert mỗi lần đồng bộ. Cột bpm cho phép null; CHECK giữ giá trị trong
-- khoảng hợp lý và mốc vùng tăng dần (chuẩn hoá đã đổi giá trị sai thành null trước khi ghi).
CREATE TABLE "source_hr_profiles" (
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"hr_max_used_bpm" integer,
	"hr_rest_used_bpm" integer,
	"lthr_bpm" integer,
	"zone1_floor_bpm" integer,
	"zone2_floor_bpm" integer,
	"zone3_floor_bpm" integer,
	"zone4_floor_bpm" integer,
	"zone5_floor_bpm" integer,
	"raw_payload_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "source_hr_profiles_pkey" PRIMARY KEY("user_id","source"),
	CONSTRAINT "source_hr_profiles_source_check" CHECK ("source_hr_profiles"."source" in ('garmin')),
	CONSTRAINT "source_hr_profiles_hr_max_check" CHECK ("source_hr_profiles"."hr_max_used_bpm" is null or "source_hr_profiles"."hr_max_used_bpm" between 100 and 240),
	CONSTRAINT "source_hr_profiles_hr_rest_check" CHECK ("source_hr_profiles"."hr_rest_used_bpm" is null or "source_hr_profiles"."hr_rest_used_bpm" between 25 and 120),
	CONSTRAINT "source_hr_profiles_lthr_check" CHECK ("source_hr_profiles"."lthr_bpm" is null or "source_hr_profiles"."lthr_bpm" between 80 and 240),
	CONSTRAINT "source_hr_profiles_zone_floor_check" CHECK (("source_hr_profiles"."zone1_floor_bpm" is null or "source_hr_profiles"."zone1_floor_bpm" between 30 and 240) and ("source_hr_profiles"."zone2_floor_bpm" is null or "source_hr_profiles"."zone2_floor_bpm" between 30 and 240) and ("source_hr_profiles"."zone3_floor_bpm" is null or "source_hr_profiles"."zone3_floor_bpm" between 30 and 240) and ("source_hr_profiles"."zone4_floor_bpm" is null or "source_hr_profiles"."zone4_floor_bpm" between 30 and 240) and ("source_hr_profiles"."zone5_floor_bpm" is null or "source_hr_profiles"."zone5_floor_bpm" between 30 and 240)),
	CONSTRAINT "source_hr_profiles_zone_order_check" CHECK (("source_hr_profiles"."zone2_floor_bpm" is null or "source_hr_profiles"."zone1_floor_bpm" is null or "source_hr_profiles"."zone2_floor_bpm" > "source_hr_profiles"."zone1_floor_bpm") and ("source_hr_profiles"."zone3_floor_bpm" is null or "source_hr_profiles"."zone2_floor_bpm" is null or "source_hr_profiles"."zone3_floor_bpm" > "source_hr_profiles"."zone2_floor_bpm") and ("source_hr_profiles"."zone4_floor_bpm" is null or "source_hr_profiles"."zone3_floor_bpm" is null or "source_hr_profiles"."zone4_floor_bpm" > "source_hr_profiles"."zone3_floor_bpm") and ("source_hr_profiles"."zone5_floor_bpm" is null or "source_hr_profiles"."zone4_floor_bpm" is null or "source_hr_profiles"."zone5_floor_bpm" > "source_hr_profiles"."zone4_floor_bpm"))
);
--> statement-breakpoint
ALTER TABLE "source_hr_profiles" ADD CONSTRAINT "source_hr_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_hr_profiles" ADD CONSTRAINT "source_hr_profiles_raw_payload_fk" FOREIGN KEY ("user_id","raw_payload_id") REFERENCES "public"."raw_payloads"("user_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- RLS theo đúng mẫu 0003 và 0009: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia
-- đình); ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin. Không có policy riêng cho
-- kinetiq_scheduler (lịch không đọc hồ sơ nhịp tim).
DO $$
DECLARE
  t text := 'source_hr_profiles';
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
