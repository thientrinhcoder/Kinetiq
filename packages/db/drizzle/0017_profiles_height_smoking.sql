-- Chiều cao (cm) và tình trạng hút thuốc người dùng nhập; chưa vào công thức điểm nào. CHECK chiều cao 100-230
-- khớp `HEIGHT_CM_RANGE` của contracts. Năm bỏ thuốc chặn trên bằng năm hiện tại giờ Asia/Ho_Chi_Minh (giá trị
-- chỉ tăng nên dòng đã ghi không bao giờ thành sai ràng buộc) và chỉ đi với `former`. RLS của `profiles` (0009)
-- áp theo dòng nên đã phủ các cột mới, không cần policy thêm.
ALTER TABLE "profiles" ADD COLUMN "height_cm" real;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "smoking_status" text DEFAULT 'unspecified' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "smoking_quit_year" integer;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_height_cm_check" CHECK ("profiles"."height_cm" between 100 and 230);--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_smoking_status_check" CHECK ("profiles"."smoking_status" in ('never', 'former', 'current', 'unspecified'));--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_smoking_quit_year_check" CHECK ("profiles"."smoking_quit_year" between 1900 and extract(year from (now() at time zone 'Asia/Ho_Chi_Minh'))::int);--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_smoking_quit_year_former_check" CHECK ("profiles"."smoking_quit_year" is null or "profiles"."smoking_status" = 'former');