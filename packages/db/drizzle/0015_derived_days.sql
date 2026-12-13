-- Căng thẳng (Spec §16) và Năng lượng (Spec §17) tự tính theo bước 2 phút, lưu theo ngày: bảng `derived_days`,
-- mỗi (người, ngày, loại `stress|energy`, phiên bản công thức) một dòng. `summary` là `StressDay`/`EnergyDay`
-- của contracts bỏ `series` và `calibration`; hai phần đó ở cột riêng; `carry` là số dư Năng lượng mang
-- sang ngày sau (chỉ dòng `energy`). Bảng `scores` giữ nguyên CHECK và ngữ nghĩa.
-- RLS ENABLE + FORCE với bốn policy theo đúng mẫu 0003. Lùi lại: `DROP TABLE "derived_days";` (dữ liệu
-- tính lại được bằng `derived:recompute`, không mất dữ liệu nguồn).
CREATE TABLE "derived_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"metric_date" date NOT NULL,
	"kind" text NOT NULL,
	"algo_version" text NOT NULL,
	"summary" jsonb NOT NULL,
	"series" jsonb NOT NULL,
	"calibration" jsonb NOT NULL,
	"carry" jsonb,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "derived_days_natural_key" UNIQUE("user_id","metric_date","kind","algo_version"),
	CONSTRAINT "derived_days_kind_check" CHECK ("derived_days"."kind" in ('stress', 'energy')),
	CONSTRAINT "derived_days_summary_check" CHECK (jsonb_typeof("derived_days"."summary") = 'object'),
	CONSTRAINT "derived_days_series_check" CHECK (jsonb_typeof("derived_days"."series") = 'array'),
	CONSTRAINT "derived_days_calibration_check" CHECK (jsonb_typeof("derived_days"."calibration") = 'object'),
	CONSTRAINT "derived_days_carry_check" CHECK (("derived_days"."kind" = 'energy' and jsonb_typeof("derived_days"."carry") = 'object') or ("derived_days"."kind" = 'stress' and "derived_days"."carry" is null))
);
--> statement-breakpoint
ALTER TABLE "derived_days" ADD CONSTRAINT "derived_days_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- RLS theo đúng mẫu 0003: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia đình);
-- ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin.
ALTER TABLE "derived_days" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "derived_days" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "derived_days_select" ON "derived_days" FOR SELECT USING (user_id = app_user_id() OR app_role() = 'admin');--> statement-breakpoint
CREATE POLICY "derived_days_insert" ON "derived_days" FOR INSERT WITH CHECK (user_id = app_user_id());--> statement-breakpoint
CREATE POLICY "derived_days_update" ON "derived_days" FOR UPDATE USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());--> statement-breakpoint
CREATE POLICY "derived_days_delete" ON "derived_days" FOR DELETE USING (user_id = app_user_id());
