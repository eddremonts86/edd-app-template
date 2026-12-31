-- Roles made in the app. The built-in ones (user, admin, super_admin) live in the code.
CREATE TABLE IF NOT EXISTS "roles" (
  "key" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "roles_name_unique" ON "roles" (lower("name"));
--> statement-breakpoint
-- What one person may or may not do whatever their role says.
CREATE TABLE IF NOT EXISTS "user_permissions" (
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "permission_id" text NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "allowed" boolean NOT NULL,
  CONSTRAINT "user_permissions_user_permission_unique" UNIQUE ("user_id", "permission_id")
);
--> statement-breakpoint
-- The history now also tells of people and of roles. Names are kept as they were.
ALTER TABLE "permission_changes"
  ADD COLUMN IF NOT EXISTS "action" text NOT NULL DEFAULT 'permission',
  ADD COLUMN IF NOT EXISTS "role_name" text,
  ADD COLUMN IF NOT EXISTS "previous_role" text,
  ADD COLUMN IF NOT EXISTS "user_name" text,
  ALTER COLUMN "role" DROP NOT NULL,
  ALTER COLUMN "permission_id" DROP NOT NULL,
  ALTER COLUMN "allowed" DROP NOT NULL;
