-- A row now overrides a module's default either way; no row means the default.
ALTER TABLE "role_permissions" ADD COLUMN IF NOT EXISTS "allowed" boolean NOT NULL DEFAULT true;
--> statement-breakpoint
-- The old seed gave role `user` the contact inbox, which holds other people's messages.
DELETE FROM "role_permissions" WHERE "role" = 'user' AND "permission_id" = 'contact_messages.read';
--> statement-breakpoint
-- Unused by the app, and both ignore `allowed`.
DROP FUNCTION IF EXISTS authorize_resource(text, text, text, text);
--> statement-breakpoint
DROP FUNCTION IF EXISTS authorize(text, text);
