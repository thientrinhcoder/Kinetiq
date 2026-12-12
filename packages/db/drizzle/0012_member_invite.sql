-- Link mời thành viên: thành viên không có mật khẩu, vào bằng link dùng một lần rồi tạo passkey.
-- Chỉ lưu SHA-256 của mã; mỗi thành viên có tối đa một link còn hiệu lực. Không bật RLS (đọc trước khi
-- có phiên), giống `login_throttle`.
CREATE TABLE "member_invite" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "member_invite_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "member_invite_expiry_check" CHECK ("member_invite"."expires_at" > "member_invite"."created_at")
);
--> statement-breakpoint
ALTER TABLE "member_invite" ADD CONSTRAINT "member_invite_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_invite" ADD CONSTRAINT "member_invite_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "member_invite_user_id_idx" ON "member_invite" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "member_invite_one_active_per_user_uidx" ON "member_invite" USING btree ("user_id") WHERE "member_invite"."used_at" is null and "member_invite"."revoked_at" is null;
