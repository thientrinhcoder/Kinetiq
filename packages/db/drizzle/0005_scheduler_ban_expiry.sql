-- Khoá có hạn đã qua `ban_expires` thì người đó phải được đồng bộ lại. Better Auth chỉ gỡ cờ `banned`
-- ở lần đăng nhập kế tiếp, nên scheduler không được dựa vào riêng cờ này.
GRANT SELECT ("ban_expires") ON "public"."user" TO "kinetiq_scheduler";
--> statement-breakpoint
-- Hàm thuộc kinetiq_scheduler: thay định nghĩa phải chạy dưới chính role đó, và role cần CREATE trên
-- schema trong lúc thay. CREATE chỉ cấp tạm trong transaction của migration rồi thu lại; chủ hàm,
-- SECURITY DEFINER, search_path và quyền EXECUTE giữ nguyên như migration 0004.
GRANT CREATE ON SCHEMA "public" TO "kinetiq_scheduler";
--> statement-breakpoint
SET LOCAL ROLE "kinetiq_scheduler";
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."list_sync_targets"()
  RETURNS TABLE ("user_id" text, "source" text, "morning_time" time)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = public, pg_temp
  AS $$
    SELECT sc.user_id, sc.source, coalesce(np.morning_time, time '06:30')
    FROM public.source_connections sc
    JOIN public."user" u ON u.id = sc.user_id
    LEFT JOIN public.notification_prefs np ON np.user_id = sc.user_id
    WHERE sc.status = 'active'
      AND NOT (u.banned AND (u.ban_expires IS NULL OR u.ban_expires > now()))
    ORDER BY sc.user_id, sc.source
  $$;
--> statement-breakpoint
RESET ROLE;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA "public" FROM "kinetiq_scheduler";
