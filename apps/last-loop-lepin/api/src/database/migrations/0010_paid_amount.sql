-- The amount due when an organiser marked the bib paid, so a later price change leaves receipts
-- untouched. Nullable with no default because DSQL adds only such columns. A null reads as the
-- amount computed from the current price, for bibs paid before this column existed.
ALTER TABLE "shotgun_requests" ADD COLUMN IF NOT EXISTS "paid_amount_cents" integer;
