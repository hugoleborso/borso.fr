CREATE TABLE "join_code_claim" (
	"join_code" text PRIMARY KEY NOT NULL,
	"game_id" uuid NOT NULL
);
--> statement-breakpoint
INSERT INTO "join_code_claim" ("join_code", "game_id") SELECT "join_code", "id" FROM "game" WHERE "status" <> 'finished' ON CONFLICT DO NOTHING;
