INSERT INTO "auth_user" ("id", "name", "email_verified", "image", "created_at", "updated_at", "username")
SELECT "id"::text, "name", false, NULL, "created_at", "created_at", "name" || '-' || "id"::text
FROM "account"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_passkey" ("id", "name", "public_key", "user_id", "credential_id", "counter", "device_type", "backed_up", "transports", "created_at", "aaguid")
SELECT "credential_id", NULL, replace(encode("public_key", 'base64'), E'\n', ''), "account_id"::text, "credential_id", "counter", 'multiDevice', false, '', "created_at", NULL
FROM "passkey"
ON CONFLICT DO NOTHING;
