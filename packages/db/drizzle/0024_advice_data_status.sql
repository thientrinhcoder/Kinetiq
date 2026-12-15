-- Trạng thái dữ liệu của bản sáng đã lưu (`recommendations.data_status`): `ready` khi sinh lúc đã có Hồi phục đêm qua,
-- `insufficient_data` khi là bản lùi. Chỉ bản `ready` được giữ cố định cả ngày; bản lùi thì API dựng lại khi đọc và
-- worker sinh lại khi dữ liệu sau ngủ về. Dòng cũ nhận mặc định `insufficient_data` (không cập nhật được dữ liệu cũ vì
-- RLS FORCE áp cả cho chủ bảng): hệ quả chỉ là bản sáng của hôm nay được dựng lại khi đọc, không mất dữ liệu.
-- Lùi lại: ALTER TABLE "recommendations" DROP CONSTRAINT "recommendations_data_status_check", DROP COLUMN "data_status";
-- xoá dòng 0024 trong drizzle.__drizzle_migrations.
ALTER TABLE "recommendations" ADD COLUMN "data_status" text DEFAULT 'insufficient_data' NOT NULL;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_data_status_check" CHECK ("recommendations"."data_status" in ('ready', 'insufficient_data'));