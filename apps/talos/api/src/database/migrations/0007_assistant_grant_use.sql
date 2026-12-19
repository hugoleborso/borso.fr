-- assistant_grant_use holds, per assistant client, the last time it called /mcp, which
-- Réglages shows as the last use. The bearer middleware writes it; the copy below carries
-- the last use the old oauth_grant rows recorded. The old table stays until a later pull
-- request drops it, so a rollback keeps it.
CREATE TABLE IF NOT EXISTS "assistant_grant_use" (
	"client_id" text PRIMARY KEY NOT NULL,
	"last_used_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
INSERT INTO "assistant_grant_use" ("client_id", "last_used_at") SELECT "client_id", max("last_used_at") FROM "oauth_grant" WHERE "last_used_at" IS NOT NULL GROUP BY "client_id" ON CONFLICT DO NOTHING;
