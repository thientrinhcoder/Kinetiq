-- Nạp thêm lịch sử cũ khi người dùng bấm: bảng `history_extensions` giữ cửa sổ, tiến độ và điểm dừng (`next_chunk_to`,
-- đi từ mới về cũ) của từng người, từng nguồn. `sync_runs.trigger` nhận thêm `history` cho các khúc này; giá trị cũ
-- giữ nguyên. Bảng là dữ liệu cá nhân nên bật RLS (ENABLE + FORCE) và bốn policy đúng mẫu các bảng khác.
CREATE TABLE "history_extensions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"window_from" date NOT NULL,
	"window_to" date NOT NULL,
	"days_total" integer NOT NULL,
	"days_loaded" integer DEFAULT 0 NOT NULL,
	"chunk_days" integer DEFAULT 7 NOT NULL,
	"next_chunk_to" date,
	"empty_days" integer DEFAULT 0 NOT NULL,
	"source_exhausted" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"last_run_id" uuid,
	"next_run_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "history_extensions_user_source_key" UNIQUE("user_id","source"),
	CONSTRAINT "history_extensions_source_check" CHECK ("history_extensions"."source" in ('garmin')),
	CONSTRAINT "history_extensions_status_check" CHECK ("history_extensions"."status" in ('pending', 'running', 'paused', 'cancelled', 'done', 'failed')),
	CONSTRAINT "history_extensions_window_check" CHECK ("history_extensions"."window_to" >= "history_extensions"."window_from"),
	CONSTRAINT "history_extensions_days_total_check" CHECK ("history_extensions"."days_total" = "history_extensions"."window_to" - "history_extensions"."window_from" + 1),
	CONSTRAINT "history_extensions_chunk_days_check" CHECK ("history_extensions"."chunk_days" between 1 and 30),
	CONSTRAINT "history_extensions_cursor_check" CHECK (case when "history_extensions"."next_chunk_to" is null then "history_extensions"."days_loaded" = "history_extensions"."days_total" else "history_extensions"."next_chunk_to" between "history_extensions"."window_from" and "history_extensions"."window_to" and "history_extensions"."days_loaded" = "history_extensions"."window_to" - "history_extensions"."next_chunk_to" end),
	CONSTRAINT "history_extensions_done_check" CHECK ("history_extensions"."status" <> 'done' or "history_extensions"."next_chunk_to" is null or "history_extensions"."source_exhausted"),
	CONSTRAINT "history_extensions_counts_check" CHECK ("history_extensions"."empty_days" >= 0 and "history_extensions"."failures" >= 0 and "history_extensions"."revision" >= 1)
);
--> statement-breakpoint
ALTER TABLE "sync_runs" DROP CONSTRAINT "sync_runs_trigger_check";--> statement-breakpoint
ALTER TABLE "history_extensions" ADD CONSTRAINT "history_extensions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD CONSTRAINT "sync_runs_trigger_check" CHECK ("sync_runs"."trigger" in ('schedule', 'manual', 'morning', 'backfill', 'history'));--> statement-breakpoint
-- Đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin'; ghi chỉ dòng của chính mình, kể cả admin.
DO $$
DECLARE
  t text := 'history_extensions';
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
