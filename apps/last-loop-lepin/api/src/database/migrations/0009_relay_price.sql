-- The price a relay team pays once, set by the organisers per edition. Nullable with no default
-- because DSQL adds only such columns. A null reads as the bib price, for rows saved before.
ALTER TABLE "edition_settings" ADD COLUMN IF NOT EXISTS "relay_price_cents" integer;
