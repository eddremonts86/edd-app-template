-- What failed on the server, where and how often. One row per distinct failure; rows not seen
-- again for 30 days are deleted by the app. No personal data: messages are masked before they get here.
CREATE TABLE IF NOT EXISTS "system_errors" (
  "source" text NOT NULL,
  "message" text NOT NULL,
  "occurrences" integer DEFAULT 1 NOT NULL,
  "first_seen_at" timestamp DEFAULT now() NOT NULL,
  "last_seen_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "system_errors_source_message_pk" PRIMARY KEY ("source", "message")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "system_errors_last_seen_at_idx" ON "system_errors" ("last_seen_at");
