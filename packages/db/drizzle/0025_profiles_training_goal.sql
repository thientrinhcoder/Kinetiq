-- Hồ sơ thêm mục tiêu phút cường độ tuần (null = chưa đặt, công thức dùng 150 phút; CHECK 30–1500 khớp
-- `WEEKLY_INTENSITY_GOAL_RANGE` của contracts) và mục tiêu thể lực (`maintain`, `improve`, `biohack`). RLS của `profiles`
-- (0009) áp theo dòng nên đã phủ các cột mới.
-- `notification_prefs.morning_time` đổi nghĩa thành "giờ đồng bộ và sinh khuyến nghị buổi sáng", mặc định 06:25. Dòng
-- đang 06:30 là mặc định cũ (chưa có màn sửa giờ nên chưa ai tự đặt) và được chuyển sang 06:25. RLS FORCE áp cả cho
-- chủ bảng nên câu UPDATE tạm tắt FORCE trong chính transaction của migration rồi bật lại; ngoài transaction này RLS
-- không đổi. `list_sync_targets()` (của kinetiq_scheduler, xem 0004, 0005) đổi giờ lùi khi chưa có dòng cài đặt sang
-- 06:25, giữ nguyên chủ hàm, SECURITY DEFINER, search_path và quyền EXECUTE.
-- Lùi lại: ALTER TABLE "profiles" DROP CONSTRAINT "profiles_training_goal_check", DROP CONSTRAINT
-- "profiles_weekly_intensity_goal_min_check", DROP COLUMN "training_goal", DROP COLUMN "weekly_intensity_goal_min";
-- ALTER TABLE "notification_prefs" ALTER COLUMN "morning_time" SET DEFAULT '06:30'; tạo lại `list_sync_targets()` như
-- 0005; xoá dòng 0025 trong drizzle.__drizzle_migrations.
ALTER TABLE "notification_prefs" ALTER COLUMN "morning_time" SET DEFAULT '06:25';--> statement-breakpoint
ALTER TABLE "notification_prefs" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "notification_prefs" SET "morning_time" = '06:25' WHERE "morning_time" = '06:30';--> statement-breakpoint
ALTER TABLE "notification_prefs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "weekly_intensity_goal_min" integer;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "training_goal" text DEFAULT 'maintain' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_weekly_intensity_goal_min_check" CHECK ("profiles"."weekly_intensity_goal_min" between 30 and 1500);--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_training_goal_check" CHECK ("profiles"."training_goal" in ('maintain', 'improve', 'biohack'));--> statement-breakpoint
GRANT CREATE ON SCHEMA "public" TO "kinetiq_scheduler";--> statement-breakpoint
SET LOCAL ROLE "kinetiq_scheduler";--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."list_sync_targets"()
  RETURNS TABLE ("user_id" text, "source" text, "morning_time" time)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = public, pg_temp
  AS $$
    SELECT sc.user_id, sc.source, coalesce(np.morning_time, time '06:25')
    FROM public.source_connections sc
    JOIN public."user" u ON u.id = sc.user_id
    LEFT JOIN public.notification_prefs np ON np.user_id = sc.user_id
    WHERE sc.status = 'active'
      AND NOT (u.banned AND (u.ban_expires IS NULL OR u.ban_expires > now()))
    ORDER BY sc.user_id, sc.source
  $$;--> statement-breakpoint
RESET ROLE;--> statement-breakpoint
REVOKE CREATE ON SCHEMA "public" FROM "kinetiq_scheduler";
