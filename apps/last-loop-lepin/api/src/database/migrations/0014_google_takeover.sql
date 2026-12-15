-- accounts.google_subject names the Google subject an account signs in with. A Google sign-in on the
-- email of a password account takes that account over, so the account keeps its id and its rows
-- while Google signs it in from then on. Nullable with no default because DSQL adds only such
-- columns, so every existing Google account, whose id is its subject, gets it here.
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "google_subject" text;
--> statement-breakpoint
UPDATE "accounts" SET "google_subject" = "id" WHERE "sign_in_method" = 'google' AND "google_subject" IS NULL;
