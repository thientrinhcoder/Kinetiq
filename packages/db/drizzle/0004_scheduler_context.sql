-- Ngữ cảnh hệ thống cho scheduler: liệt kê người cần đồng bộ mà không mở bảng dữ liệu cá nhân.
-- kinetiq_app tự đặt được mọi GUC, nên một "ngữ cảnh system" bằng GUC sẽ giả mạo được. Thay vào đó,
-- hàm list_sync_targets() chạy SECURITY DEFINER dưới role kinetiq_scheduler (NOLOGIN, db:setup tạo),
-- role này chỉ đọc được đúng các cột dưới đây; kinetiq_app chỉ được gọi hàm, không SET ROLE được.
GRANT USAGE ON SCHEMA "public" TO "kinetiq_scheduler";
--> statement-breakpoint
GRANT SELECT ("id", "banned") ON "public"."user" TO "kinetiq_scheduler";
--> statement-breakpoint
GRANT SELECT ("user_id", "source", "status") ON "public"."source_connections" TO "kinetiq_scheduler";
--> statement-breakpoint
GRANT SELECT ("user_id", "morning_time") ON "public"."notification_prefs" TO "kinetiq_scheduler";
--> statement-breakpoint
-- Policy SELECT riêng cho kinetiq_scheduler, OR với policy <bảng>_select chung: scheduler thấy mọi dòng
-- của hai bảng này mà không cần ngữ cảnh người dùng. Quyền cột ở trên giới hạn cột nó đọc được.
CREATE POLICY "source_connections_select_scheduler" ON "public"."source_connections"
  FOR SELECT TO "kinetiq_scheduler" USING (true);
--> statement-breakpoint
CREATE POLICY "notification_prefs_select_scheduler" ON "public"."notification_prefs"
  FOR SELECT TO "kinetiq_scheduler" USING (true);
--> statement-breakpoint
-- Người không bị khoá có kết nối active, kèm giờ tin sáng (06:30 khi chưa có dòng notification_prefs).
CREATE FUNCTION "public"."list_sync_targets"()
  RETURNS TABLE ("user_id" text, "source" text, "morning_time" time)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = public, pg_temp
  AS $$
    SELECT sc.user_id, sc.source, coalesce(np.morning_time, time '06:30')
    FROM public.source_connections sc
    JOIN public."user" u ON u.id = sc.user_id
    LEFT JOIN public.notification_prefs np ON np.user_id = sc.user_id
    WHERE sc.status = 'active' AND NOT u.banned
    ORDER BY sc.user_id, sc.source
  $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."list_sync_targets"() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."list_sync_targets"() TO "kinetiq_app";
--> statement-breakpoint
-- Đổi chủ hàm sang kinetiq_scheduler. Postgres đòi kinetiq_owner SET ROLE được sang role đó (db:setup
-- cấp) và chủ mới có CREATE trên schema; CREATE chỉ cấp tạm trong transaction của migration rồi thu lại.
GRANT CREATE ON SCHEMA "public" TO "kinetiq_scheduler";
--> statement-breakpoint
ALTER FUNCTION "public"."list_sync_targets"() OWNER TO "kinetiq_scheduler";
--> statement-breakpoint
REVOKE CREATE ON SCHEMA "public" FROM "kinetiq_scheduler";
