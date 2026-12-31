CREATE TABLE "ai_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_conversations_id_user_id_key" UNIQUE("id","user_id")
);
--> statement-breakpoint
CREATE TABLE "ai_keys" (
	"user_id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"encrypted_key" "bytea" NOT NULL,
	"key_iv" "bytea" NOT NULL,
	"key_last4" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"last_checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_keys_provider_check" CHECK ("ai_keys"."provider" in ('anthropic', 'openai', 'google', 'openrouter')),
	CONSTRAINT "ai_keys_status_check" CHECK ("ai_keys"."status" in ('active', 'invalid', 'no_credit')),
	CONSTRAINT "ai_keys_iv_check" CHECK (octet_length("ai_keys"."key_iv") = 12),
	CONSTRAINT "ai_keys_encrypted_key_check" CHECK (octet_length("ai_keys"."encrypted_key") > 16),
	CONSTRAINT "ai_keys_last4_check" CHECK (char_length("ai_keys"."key_last4") = 4)
);
--> statement-breakpoint
CREATE TABLE "ai_memories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_memories_content_check" CHECK (char_length(btrim("ai_memories"."content")) between 1 and 200)
);
--> statement-breakpoint
CREATE TABLE "ai_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" text NOT NULL,
	"status" text NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"evidence" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error_code" text,
	"emergency" boolean DEFAULT false NOT NULL,
	"client_message_id" uuid,
	"provider" text,
	"model" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_messages_user_client_message_key" UNIQUE("user_id","client_message_id"),
	CONSTRAINT "ai_messages_role_check" CHECK ("ai_messages"."role" in ('user', 'assistant')),
	CONSTRAINT "ai_messages_status_check" CHECK ("ai_messages"."status" in ('streaming', 'complete', 'stopped', 'failed')),
	CONSTRAINT "ai_messages_evidence_check" CHECK (jsonb_typeof("ai_messages"."evidence") = 'array')
);
--> statement-breakpoint
CREATE TABLE "ai_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"consent_processing" boolean DEFAULT false NOT NULL,
	"consent_history" boolean DEFAULT false NOT NULL,
	"consent_version" text,
	"consent_at" timestamp with time zone,
	"goal" text,
	"address_form" text DEFAULT 'ban' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_settings_consent_check" CHECK ("ai_settings"."consent_processing" or not "ai_settings"."consent_history"),
	CONSTRAINT "ai_settings_consent_version_check" CHECK (not "ai_settings"."consent_processing" or ("ai_settings"."consent_version" is not null and "ai_settings"."consent_at" is not null)),
	CONSTRAINT "ai_settings_goal_check" CHECK (char_length("ai_settings"."goal") between 1 and 200),
	CONSTRAINT "ai_settings_address_form_check" CHECK ("ai_settings"."address_form" in ('ban', 'anh', 'chi', 'em', 'co', 'chu', 'bac'))
);
--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_usage_pkey" PRIMARY KEY("user_id","day","kind"),
	CONSTRAINT "ai_usage_kind_check" CHECK ("ai_usage"."kind" in ('chat', 'advice')),
	CONSTRAINT "ai_usage_counts_check" CHECK ("ai_usage"."count" >= 0 and "ai_usage"."input_tokens" >= 0 and "ai_usage"."output_tokens" >= 0)
);
--> statement-breakpoint
ALTER TABLE "recommendations" DROP CONSTRAINT "recommendations_window_check";--> statement-breakpoint
ALTER TABLE "recommendations" ADD COLUMN "input_hash" text;--> statement-breakpoint
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_keys" ADD CONSTRAINT "ai_keys_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_memories" ADD CONSTRAINT "ai_memories_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_fk" FOREIGN KEY ("conversation_id","user_id") REFERENCES "public"."ai_conversations"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_settings" ADD CONSTRAINT "ai_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_conversations_user_updated_idx" ON "ai_conversations" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "ai_memories_user_created_idx" ON "ai_memories" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "ai_messages_conversation_created_idx" ON "ai_messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_window_check" CHECK ("recommendations"."window" in ('morning', 'training', 'evening'));--> statement-breakpoint
-- Khoá AI, hội thoại và ghi nhớ là riêng tư tuyệt đối: chỉ chính chủ đọc được, vai trò admin cũng không.
ALTER TABLE "ai_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_settings" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "ai_settings_select" ON "ai_settings" FOR SELECT USING ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_settings_insert" ON "ai_settings" FOR INSERT WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_settings_update" ON "ai_settings" FOR UPDATE USING ("user_id" = app_user_id()) WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_settings_delete" ON "ai_settings" FOR DELETE USING ("user_id" = app_user_id());--> statement-breakpoint
ALTER TABLE "ai_keys" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_keys" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "ai_keys_select" ON "ai_keys" FOR SELECT USING ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_keys_insert" ON "ai_keys" FOR INSERT WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_keys_update" ON "ai_keys" FOR UPDATE USING ("user_id" = app_user_id()) WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_keys_delete" ON "ai_keys" FOR DELETE USING ("user_id" = app_user_id());--> statement-breakpoint
ALTER TABLE "ai_conversations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_conversations" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "ai_conversations_select" ON "ai_conversations" FOR SELECT USING ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_conversations_insert" ON "ai_conversations" FOR INSERT WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_conversations_update" ON "ai_conversations" FOR UPDATE USING ("user_id" = app_user_id()) WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_conversations_delete" ON "ai_conversations" FOR DELETE USING ("user_id" = app_user_id());--> statement-breakpoint
ALTER TABLE "ai_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_messages" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "ai_messages_select" ON "ai_messages" FOR SELECT USING ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_messages_insert" ON "ai_messages" FOR INSERT WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_messages_update" ON "ai_messages" FOR UPDATE USING ("user_id" = app_user_id()) WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_messages_delete" ON "ai_messages" FOR DELETE USING ("user_id" = app_user_id());--> statement-breakpoint
ALTER TABLE "ai_memories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_memories" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "ai_memories_select" ON "ai_memories" FOR SELECT USING ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_memories_insert" ON "ai_memories" FOR INSERT WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_memories_update" ON "ai_memories" FOR UPDATE USING ("user_id" = app_user_id()) WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_memories_delete" ON "ai_memories" FOR DELETE USING ("user_id" = app_user_id());--> statement-breakpoint
ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_usage" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "ai_usage_select" ON "ai_usage" FOR SELECT USING ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_usage_insert" ON "ai_usage" FOR INSERT WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_usage_update" ON "ai_usage" FOR UPDATE USING ("user_id" = app_user_id()) WITH CHECK ("user_id" = app_user_id());--> statement-breakpoint
CREATE POLICY "ai_usage_delete" ON "ai_usage" FOR DELETE USING ("user_id" = app_user_id());
