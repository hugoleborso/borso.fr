-- A member turns a setlist into a playlist of the band's one Spotify account.
--
-- "spotify_connection" holds that account in one row, whose id is always 1.
-- refresh_token is a secret stored plain, so no preview copies the table and
-- no reader role sees it (ADR-2026-12-26T0053). refused_at is set when Spotify
-- answers that the token no longer works.
--
-- A setlist remembers the playlist it became, the account that holds it and
-- when it was last sent. spotify_playlist_claimed_at is set while one request
-- creates the playlist, so two exports at once create one.
--
-- song.spotify_checked_at is when Spotify last answered about the song. With
-- no spotify_track_id beside it, Spotify does not carry the song.
--
-- The added columns stay nullable forever: DSQL accepts ADD COLUMN with no
-- constraint clause only. A null reads as never exported and never asked, so
-- the rows written before this migration need no backfill.
CREATE TABLE IF NOT EXISTS "spotify_connection" (
  "id" integer PRIMARY KEY,
  "account_id" text NOT NULL,
  "account_name" text,
  "refresh_token" text NOT NULL,
  "authorized_at" timestamp with time zone NOT NULL,
  "refused_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_id" text;
--> statement-breakpoint
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_account_id" text;
--> statement-breakpoint
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_exported_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_claimed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "song" ADD COLUMN IF NOT EXISTS "spotify_checked_at" timestamp with time zone;
