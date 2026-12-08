CREATE TABLE "login_throttle" (
	"email" text PRIMARY KEY NOT NULL,
	"failed_login_count" integer DEFAULT 0 NOT NULL,
	"failed_login_window_start" timestamp with time zone,
	"locked_until" timestamp with time zone,
	CONSTRAINT "login_throttle_failed_login_count_check" CHECK ("login_throttle"."failed_login_count" >= 0)
);
