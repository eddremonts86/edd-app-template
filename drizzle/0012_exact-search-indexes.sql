-- migrate: no-transaction
-- Exact search compares lower(column) with the lower-cased term. Hash indexes: equality is all it
-- needs, and they take a value of any length, where a btree refuses a long message. Built
-- CONCURRENTLY so the tables stay writable. Safe to run again.
DROP INDEX CONCURRENTLY IF EXISTS "users_name_lower_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_name_lower_idx" ON "users" USING hash (lower("name"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "users_email_lower_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "users_email_lower_idx" ON "users" USING hash (lower("email"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_email_lower_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_email_lower_idx" ON "contact_messages" USING hash (lower("email"));
--> statement-breakpoint
DROP INDEX CONCURRENTLY IF EXISTS "contact_messages_message_lower_idx";
--> statement-breakpoint
CREATE INDEX CONCURRENTLY "contact_messages_message_lower_idx" ON "contact_messages" USING hash (lower("message"));
--> statement-breakpoint
-- An expression has no statistics until the table is analyzed: without them the planner guesses.
ANALYZE "users";
--> statement-breakpoint
ANALYZE "contact_messages";
