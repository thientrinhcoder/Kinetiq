-- Trạng thái `needs_reauth` (key từng active nay bị Garmin từ chối khi đồng bộ) và mã lỗi của lần
-- kiểm tra hoặc đồng bộ gần nhất. list_sync_targets() (0004, 0005) chỉ chọn `sc.status = 'active'`,
-- nên người có kết nối `needs_reauth`, `invalid` hay `unverified` đã bị bỏ khỏi lịch đồng bộ mà không
-- cần thay hàm: giữ nguyên chủ hàm kinetiq_scheduler, SECURITY DEFINER và quyền EXECUTE. Cột mới không
-- cấp cho kinetiq_scheduler vì hàm không đọc nó.
ALTER TABLE "source_connections" DROP CONSTRAINT "source_connections_status_check";--> statement-breakpoint
ALTER TABLE "source_connections" ADD COLUMN "last_error_code" text;--> statement-breakpoint
ALTER TABLE "source_connections" ADD CONSTRAINT "source_connections_last_error_code_check" CHECK ("source_connections"."last_error_code" in ('INVALID_KEY', 'KEY_EXPIRED', 'RATE_LIMITED', 'UPSTREAM_UNAVAILABLE'));--> statement-breakpoint
ALTER TABLE "source_connections" ADD CONSTRAINT "source_connections_status_check" CHECK ("source_connections"."status" in ('unverified', 'active', 'invalid', 'needs_reauth'));