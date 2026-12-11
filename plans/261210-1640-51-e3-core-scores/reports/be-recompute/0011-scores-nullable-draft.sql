-- Dòng `scores` được có `value` và `confidence` null: ngày có dòng nhưng không tính được điểm (Hồi phục
-- thiếu HRV, giấc ngủ chính dưới 3 giờ) vẫn lưu lý do ở `components.flags`; Giấc ngủ, Strain khi nền HRV
-- còn đang học (n < 7) lưu `confidence` null. CHECK `scores_value_range_check` và
-- `scores_confidence_check` giữ nguyên: Postgres coi CHECK có giá trị NULL là đạt, nên hai ràng buộc chỉ
-- áp khi cột có giá trị. Dòng cũ không đổi.
ALTER TABLE "scores" ALTER COLUMN "value" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "scores" ALTER COLUMN "confidence" DROP NOT NULL;
