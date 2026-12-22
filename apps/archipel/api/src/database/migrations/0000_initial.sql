CREATE TABLE "friend_group_member" (
	"group_id" text NOT NULL,
	"player_id" text NOT NULL,
	"joined_at" timestamp with time zone NOT NULL,
	CONSTRAINT "friend_group_member_group_id_player_id_pk" PRIMARY KEY("group_id","player_id")
);
--> statement-breakpoint
CREATE TABLE "friend_group" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "game_action" (
	"game_code" text NOT NULL,
	"revision" integer NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"outcome" text,
	"revision_seen" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "game_action_game_code_revision_pk" PRIMARY KEY("game_code","revision")
);
--> statement-breakpoint
CREATE TABLE "game" (
	"code" text PRIMARY KEY NOT NULL,
	"settings" text NOT NULL,
	"map_seed" text NOT NULL,
	"status" text NOT NULL,
	"revision" integer NOT NULL,
	"snapshot" text NOT NULL,
	"group_id" text,
	"host_seat" integer NOT NULL,
	"rematch_code" text,
	"created_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "seat_absence" (
	"game_code" text NOT NULL,
	"seat_index" integer NOT NULL,
	"since" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "seat_absence_game_code_seat_index_since_pk" PRIMARY KEY("game_code","seat_index","since")
);
--> statement-breakpoint
CREATE TABLE "seat" (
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
	CONSTRAINT "seat_game_code_seat_index_pk" PRIMARY KEY("game_code","seat_index")
);
--> statement-breakpoint
CREATE TABLE "socket_connection" (
	"connection_id" text PRIMARY KEY NOT NULL,
	"game_code" text NOT NULL,
	"seat_index" integer,
	"connected_at" timestamp with time zone NOT NULL,
	"disconnected_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "game_group_id_idx" ON "game" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "seat_player_id_idx" ON "seat" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "socket_connection_game_code_idx" ON "socket_connection" USING btree ("game_code");