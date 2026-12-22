CREATE TABLE "seat_token" (
	"game_code" text NOT NULL,
	"token_hash" text NOT NULL,
	"seat_index" integer NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	CONSTRAINT "seat_token_game_code_token_hash_pk" PRIMARY KEY("game_code","token_hash")
);
