CREATE TABLE "seat_departure" (
	"game_code" text NOT NULL,
	"seat_index" integer NOT NULL,
	"kind" text NOT NULL,
	"player_id" text,
	"token_hash" text,
	"nickname" text NOT NULL,
	"colour" text NOT NULL,
	"bot_level" text,
	"bot_style" text,
	"claimed_at" timestamp with time zone NOT NULL,
	"ready_at" timestamp with time zone,
	"left_at" timestamp with time zone NOT NULL,
	CONSTRAINT "seat_departure_game_code_seat_index_claimed_at_pk" PRIMARY KEY("game_code","seat_index","claimed_at")
);
--> statement-breakpoint
ALTER TABLE "game" ADD COLUMN "closed_at" timestamp with time zone;