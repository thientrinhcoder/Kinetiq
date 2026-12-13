-- Thêm loại điểm `training_status` (Trạng thái tập luyện) và cột `daily_metrics.hrv_status` (HRV Status của
-- Garmin, đầu vào của nhãn). Cột mới cho phép null: ngày chưa chuẩn hoá lại thì null, không gán giá trị. Chỉ nới
-- ràng buộc kind; không đụng dòng đã có.
ALTER TABLE "scores" DROP CONSTRAINT "scores_kind_check";--> statement-breakpoint
ALTER TABLE "daily_metrics" ADD COLUMN "hrv_status" text;--> statement-breakpoint
ALTER TABLE "scores" ADD CONSTRAINT "scores_kind_check" CHECK ("scores"."kind" in ('recovery', 'sleep', 'strain', 'stress', 'training_status'));
