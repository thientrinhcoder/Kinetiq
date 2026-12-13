-- Kết quả xét nghiệm của người dùng: mỗi dòng một chỉ số của một lần khám, giá trị lưu nguyên đơn vị đã nhập.
-- `analyte` có CHECK theo danh mục 13 mã (docs/lab-results-catalog.md), `source` chỉ `manual` hoặc `photo`.
-- Không lưu ảnh phiếu. Chỉ mục phục vụ danh sách mới nhất trước của chính người dùng.
CREATE TABLE "lab_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"measured_on" date NOT NULL,
	"analyte" text NOT NULL,
	"name" text,
	"value" real NOT NULL,
	"unit" text NOT NULL,
	"ref_low" real,
	"ref_high" real,
	"ref_text" text,
	"lab_name" text,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lab_results_analyte_check" CHECK ("lab_results"."analyte" in ('glucose_fasting', 'hba1c', 'cholesterol_total', 'ldl_c', 'hdl_c', 'triglycerides', 'bp_systolic', 'bp_diastolic', 'uric_acid', 'creatinine', 'alt', 'ast', 'other')),
	CONSTRAINT "lab_results_source_check" CHECK ("lab_results"."source" in ('manual', 'photo'))
);
--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lab_results_user_measured_idx" ON "lab_results" USING btree ("user_id","measured_on" DESC NULLS LAST);
--> statement-breakpoint
-- RLS theo đúng mẫu 0009: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin' (chủ gia đình);
-- ghi (insert, update, delete) chỉ dòng của chính mình, kể cả admin. Không có policy riêng cho kinetiq_scheduler.
DO $$
DECLARE
  t text := 'lab_results';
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
