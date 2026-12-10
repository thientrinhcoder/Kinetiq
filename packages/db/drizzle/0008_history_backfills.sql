-- Nạp lịch sử lần đầu (#39): bảng `history_backfills` giữ cửa sổ 28 ngày, tiến độ và điểm dừng
-- (`next_chunk_from`) của từng người, từng nguồn; `sync_runs.trigger` thêm `backfill` cho các khúc nạp
-- lịch sử. Bảng là dữ liệu cá nhân nên bật RLS (ENABLE + FORCE) và bốn policy đúng mẫu 0003.
CREATE TABLE "history_backfills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'garmin' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"window_from" date NOT NULL,
	"window_to" date NOT NULL,
	"days_total" integer NOT NULL,
	"days_loaded" integer DEFAULT 0 NOT NULL,
	"chunk_days" integer DEFAULT 7 NOT NULL,
	"next_chunk_from" date,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"last_run_id" uuid,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "history_backfills_user_source_key" UNIQUE("user_id","source"),
	CONSTRAINT "history_backfills_source_check" CHECK ("history_backfills"."source" in ('garmin')),
	CONSTRAINT "history_backfills_status_check" CHECK ("history_backfills"."status" in ('pending', 'running', 'done', 'failed')),
	CONSTRAINT "history_backfills_window_check" CHECK ("history_backfills"."window_to" >= "history_backfills"."window_from"),
	CONSTRAINT "history_backfills_days_total_check" CHECK ("history_backfills"."days_total" = "history_backfills"."window_to" - "history_backfills"."window_from" + 1),
	CONSTRAINT "history_backfills_chunk_days_check" CHECK ("history_backfills"."chunk_days" between 1 and 30),
	CONSTRAINT "history_backfills_days_loaded_check" CHECK ("history_backfills"."days_loaded" between 0 and "history_backfills"."days_total"),
	CONSTRAINT "history_backfills_cursor_check" CHECK (("history_backfills"."next_chunk_from" is null) = ("history_backfills"."days_loaded" = "history_backfills"."days_total") and ("history_backfills"."next_chunk_from" is null or "history_backfills"."next_chunk_from" between "history_backfills"."window_from" and "history_backfills"."window_to")),
	CONSTRAINT "history_backfills_done_check" CHECK ("history_backfills"."status" <> 'done' or "history_backfills"."next_chunk_from" is null)
);
--> statement-breakpoint
ALTER TABLE "sync_runs" DROP CONSTRAINT "sync_runs_trigger_check";--> statement-breakpoint
ALTER TABLE "history_backfills" ADD CONSTRAINT "history_backfills_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD CONSTRAINT "sync_runs_trigger_check" CHECK ("sync_runs"."trigger" in ('schedule', 'manual', 'morning', 'backfill'));--> statement-breakpoint
-- RLS theo đúng mẫu 0003: đọc dòng của chính mình hoặc mọi dòng khi app.role = 'admin'; ghi chỉ dòng
-- của chính mình, kể cả admin. Không có policy riêng cho kinetiq_scheduler (lịch không đọc bảng này).
DO $$
DECLARE
  t text := 'history_backfills';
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
