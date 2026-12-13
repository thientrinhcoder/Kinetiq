-- Chuẩn hoá thêm từ `daily-summaries` đã có: calo tiêu hao cả ngày (tổng, vận động, nghỉ) và mục tiêu phút
-- cường độ của tuần theo Garmin (`daily_metrics.intensity_minutes_goal`). Cột mới cho phép null: ngày chưa
-- nạp lại thì null, không gán 0. Nằm trong policy theo dòng đã có của `daily_metrics`.
ALTER TABLE "daily_metrics" ADD COLUMN "calories_total" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "calories_active" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "calories_resting" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "intensity_minutes_goal" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_calories_check" CHECK (("daily_metrics"."calories_total" is null or "daily_metrics"."calories_total" >= 0) and ("daily_metrics"."calories_active" is null or "daily_metrics"."calories_active" >= 0) and ("daily_metrics"."calories_resting" is null or "daily_metrics"."calories_resting" >= 0));--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_intensity_minutes_goal_check" CHECK ("daily_metrics"."intensity_minutes_goal" is null or "daily_metrics"."intensity_minutes_goal" > 0);
