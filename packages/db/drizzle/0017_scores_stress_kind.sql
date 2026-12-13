-- Thêm loại điểm `stress` (Căng thẳng trong ngày): `value` là stress.avg 0–100, chuỗi 10 phút, thời gian theo
-- dải và stress khi ngủ nằm trong `components`. Chỉ nới ràng buộc kind; không đụng dòng đã có.
ALTER TABLE "scores" DROP CONSTRAINT "scores_kind_check";--> statement-breakpoint
ALTER TABLE "scores" ADD CONSTRAINT "scores_kind_check" CHECK ("scores"."kind" in ('recovery', 'sleep', 'strain', 'stress'));