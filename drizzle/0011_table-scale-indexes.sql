-- migrate: no-transaction
-- Indexes for the server-paged tables over millions of rows. They are built CONCURRENTLY so a live
-- table stays writable, which Postgres only allows outside a transaction. Safe to run again.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_name_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_name_sort_idx" ON "users" ((translate(lower("name"), 'áàâäãéèêëíìîïóòôöõúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') collate "C"), ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_role_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_role_sort_idx" ON "users" ((translate(lower("role"), 'áàâäãéèêëíìîïóòôöõúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') collate "C"), ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_provider_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_provider_sort_idx" ON "users" ((translate(lower("provider"), 'áàâäãéèêëíìîïóòôöõúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') collate "C"), ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_created_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_created_sort_idx" ON "users" ("created_at", ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_role_created_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_role_created_idx" ON "users" ("role", "created_at", ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_provider_created_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_provider_created_idx" ON "users" ("provider", "created_at", ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_name_trgm_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_name_trgm_idx" ON "users" USING gin ("name" gin_trgm_ops);
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_email_trgm_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_email_trgm_idx" ON "users" USING gin ("email" gin_trgm_ops);
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_email_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_email_sort_idx" ON "contact_messages" ((translate(lower("email"), 'áàâäãéèêëíìîïóòôöõúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') collate "C"), ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_project_type_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_project_type_sort_idx" ON "contact_messages" ((translate(lower("project_type"), 'áàâäãéèêëíìîïóòôöõúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') collate "C"), ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_status_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_status_sort_idx" ON "contact_messages" ((translate(lower("status"), 'áàâäãéèêëíìîïóòôöõúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') collate "C"), ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_created_sort_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_created_sort_idx" ON "contact_messages" ("created_at", ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_status_created_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_status_created_idx" ON "contact_messages" ("status", "created_at", ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_project_type_created_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_project_type_created_idx" ON "contact_messages" ("project_type", "created_at", ("id" collate "C"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_email_trgm_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_email_trgm_idx" ON "contact_messages" USING gin ("email" gin_trgm_ops);
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_message_trgm_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_message_trgm_idx" ON "contact_messages" USING gin ("message" gin_trgm_ops);
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "notifications_recipient_created_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "notifications_recipient_created_idx" ON "notifications" ("recipient_user_id", "created_at");
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_created_at_idx";
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_status_idx";
