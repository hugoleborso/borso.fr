-- Station passages and the relay runner of a loop. station_passages holds one row per runner,
-- loop and station, written with its capture source. loop_punches.ran_by_account_id names the
-- relay member who ran the loop.
CREATE TABLE IF NOT EXISTS "station_passages" (
	"edition_slug" text NOT NULL,
	"runner_slug" text NOT NULL,
	"loop_index" integer NOT NULL,
	"station_id" text NOT NULL,
	"passed_at" timestamp with time zone NOT NULL,
	"source" text NOT NULL,
	"recorded_by_account_id" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "station_passages_edition_slug_runner_slug_loop_index_station_id_pk" PRIMARY KEY("edition_slug","runner_slug","loop_index","station_id")
);
--> statement-breakpoint
ALTER TABLE "loop_punches" ADD COLUMN IF NOT EXISTS "ran_by_account_id" text;
