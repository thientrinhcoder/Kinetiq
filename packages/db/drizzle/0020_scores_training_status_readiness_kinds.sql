-- Thêm hai loại điểm `training_status` (Trạng thái tập luyện) và `readiness` (Sẵn sàng tập). Chỉ nới ràng buộc kind;
-- không đụng dòng đã có. Rollback: xoá dòng của hai kind mới rồi đặt lại CHECK như 0011.
ALTER TABLE "scores" DROP CONSTRAINT "scores_kind_check";--> statement-breakpoint
ALTER TABLE "scores" ADD CONSTRAINT "scores_kind_check" CHECK ("scores"."kind" in ('recovery', 'sleep', 'strain', 'training_status', 'readiness'));
