-- A song can be made from other tracks, one for an inspired song and two or
-- more for a mashup. source_tracks is their ordered list as JSON
-- (SourceTrack in domain/source-track.core.ts).
--
-- It stays nullable forever: DSQL accepts ADD COLUMN with no constraint
-- clause only. A null reads as an empty list, so no song needs a backfill.
ALTER TABLE "song" ADD COLUMN IF NOT EXISTS "source_tracks" text;
