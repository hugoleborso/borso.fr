-- Copies every account into the Better Auth tables, so each runner and organiser keeps the id,
-- the Google subject and the scrypt hash they sign in with. The old tables stay untouched.
-- Copied rows carry deterministic ids, so a second run inserts nothing.
-- Google accounts first: auth_user.email is unique, so when one email (in any case) is held by a
-- Google account and by a password account, the Google account keeps it and the password account
-- is skipped, which is what its next Google sign-in did before the switch.
INSERT INTO "auth_user" ("id", "name", "email", "email_verified", "must_choose_password", "created_at", "updated_at")
SELECT "id", "display_name", lower(trim("email")), true, false, "created_at", "updated_at"
FROM "accounts"
WHERE "google_subject" IS NOT NULL
ORDER BY "updated_at" DESC
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- The Google account keeps a shared email: a password account whose email a Google account
-- already holds gets no auth_user row, so it loses password sign-in.
INSERT INTO "auth_user" ("id", "name", "email", "email_verified", "must_choose_password", "created_at", "updated_at")
SELECT "accounts"."id", "accounts"."display_name", "password_credentials"."email", false,
  "password_credentials"."must_choose_password", "accounts"."created_at", "accounts"."updated_at"
FROM "password_credentials"
INNER JOIN "accounts" ON "accounts"."id" = "password_credentials"."account_id"
WHERE "accounts"."google_subject" IS NULL
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_account" ("id", "account_id", "provider_id", "user_id", "created_at", "updated_at")
SELECT 'copied:google:' || "google_subject", "google_subject", 'google', "id", "created_at", "updated_at"
FROM "accounts"
WHERE "google_subject" IS NOT NULL
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_account" ("id", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
SELECT 'copied:password:' || "password_credentials"."account_id", "password_credentials"."account_id",
  'credential', "password_credentials"."account_id", "password_credentials"."password_hash",
  "password_credentials"."created_at", "password_credentials"."created_at"
FROM "password_credentials"
WHERE EXISTS (
  SELECT 1 FROM "auth_user"
  WHERE "auth_user"."id" = "password_credentials"."account_id"
    AND "auth_user"."email" = "password_credentials"."email"
)
AND NOT EXISTS (
  SELECT 1 FROM "auth_account"
  WHERE "auth_account"."user_id" = "password_credentials"."account_id"
    AND "auth_account"."provider_id" = 'google'
)
ON CONFLICT DO NOTHING;
