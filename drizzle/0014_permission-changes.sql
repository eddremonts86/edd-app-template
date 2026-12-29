-- Who switched a permission, and when. Append only.
CREATE TABLE IF NOT EXISTS "permission_changes" (
  "id" text PRIMARY KEY NOT NULL,
  "role" text NOT NULL,
  "permission_id" text NOT NULL,
  "allowed" boolean NOT NULL,
  "changed_by" text NOT NULL,
  "changed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "permission_changes_changed_at_idx" ON "permission_changes" ("changed_at");
