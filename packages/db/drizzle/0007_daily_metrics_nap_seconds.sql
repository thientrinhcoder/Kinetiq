-- Ngủ trưa của ngày không có giấc ngủ chính (sleeps cần sleep_start nên không lưu được ở đó).
-- Đánh số 0007 vì 0006 thuộc luồng khác; phiên điều phối sắp lại journal khi gộp nhánh.
ALTER TABLE "daily_metrics" ADD COLUMN "nap_seconds" integer;--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_nap_seconds_check" CHECK ("daily_metrics"."nap_seconds" is null or "daily_metrics"."nap_seconds" >= 0);