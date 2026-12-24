-- A concert can draw winners among its sign-ups. drawn_at is the time a
-- sign-up won: a value makes it a winner, a null does not. A second draw
-- clears the values of the first in the transaction that writes its own.
--
-- The column stays nullable forever: DSQL accepts ADD COLUMN with no
-- constraint clause only. The sign-ups written before this migration never
-- won a saved draw, so they need no backfill.
ALTER TABLE "concert_registration" ADD COLUMN IF NOT EXISTS "drawn_at" timestamp with time zone;
