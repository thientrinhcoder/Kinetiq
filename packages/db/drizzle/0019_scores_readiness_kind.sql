-- Thêm loại điểm `readiness` (Sẵn sàng tập). Chỉ nới ràng buộc kind; không đụng dòng đã có.
ALTER TABLE "scores" DROP CONSTRAINT "scores_kind_check";--> statement-breakpoint
ALTER TABLE "scores" ADD CONSTRAINT "scores_kind_check" CHECK ("scores"."kind" in ('recovery', 'sleep', 'strain', 'stress', 'training_status', 'readiness'));