-- Email and password accounts beside Google ones. password_credentials holds one scrypt hash per
-- email, the email as primary key so a second password account for it is refused at write time.
-- must_choose_password is true once an organiser set a temporary password, until its owner picks one.
-- password_sign_in_failures counts the sign-in attempts per email within a window.
-- accounts.sign_in_method names how an account signs in, 'google' or 'password'. Nullable with no
-- default because DSQL adds only such columns, so every existing account, all from Google, gets
-- 'google' here and every write names it. The organiser role reads only 'google' accounts.
CREATE TABLE IF NOT EXISTS "password_credentials" (
	"email" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"password_hash" text NOT NULL,
	"must_choose_password" boolean NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "password_sign_in_failures" (
	"email" text PRIMARY KEY NOT NULL,
	"attempt_count" integer NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "sign_in_method" text;
--> statement-breakpoint
UPDATE "accounts" SET "sign_in_method" = 'google' WHERE "sign_in_method" IS NULL;
