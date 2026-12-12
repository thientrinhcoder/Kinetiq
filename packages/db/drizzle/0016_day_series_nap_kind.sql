-- Thêm loại `nap` cho `day_series`: mỗi giấc ngủ trưa một cặp `[phút bắt đầu, phút kết thúc]` tính từ 00:00 giờ
-- Việt Nam của ngày bắt đầu giấc. Chỉ đổi CHECK, không đụng dữ liệu; RLS của bảng (0014) giữ nguyên.
-- Rollback: xoá dòng `kind = 'nap'` rồi đặt lại CHECK không có `nap`.
ALTER TABLE "day_series" DROP CONSTRAINT "day_series_kind_check";--> statement-breakpoint
ALTER TABLE "day_series" ADD CONSTRAINT "day_series_kind_check" CHECK ("day_series"."kind" in ('hrv', 'body_battery', 'spo2', 'hr_abnormal', 'nap'));