-- Copies every member credential, passkey and live assistant grant into the
-- Better Auth tables of 0037, so each member signs in with what they already
-- hold and each connector keeps answering (ADR-2026-12-19T1234).
--
-- Every row gets a deterministic id and every statement ends in
-- ON CONFLICT DO NOTHING or WHERE NOT EXISTS, so a rerun inserts nothing new.
-- A copied account id starts with copied: and a copied passkey keeps aaguid
-- NULL, which Better Auth never writes, so a failure log tells a copied
-- credential from a new one. One statement per chunk: DSQL runs each as its own
-- transaction. The old tables are read and never written.
--
-- auth_user.login is <username>-<member id>: Better Auth needs a unique email
-- field and pragma members have none.
INSERT INTO "auth_user" ("id", "name", "email_verified", "image", "created_at", "updated_at", "login", "username", "display_username")
SELECT credential."member_id"::text, member."first_name", false, NULL, credential."created_at", credential."created_at",
	credential."username" || '-' || credential."member_id"::text, credential."username", credential."username"
FROM "member_credential" credential
JOIN "member" member ON member."id" = credential."member_id"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- The argon2id hash moves as stored; pragma's own verify reads it.
INSERT INTO "auth_account" ("id", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
SELECT 'copied:password:' || credential."member_id"::text, credential."member_id"::text, 'credential',
	credential."member_id"::text, credential."password_hash", credential."created_at", credential."created_at"
FROM "member_credential" credential
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Better Auth stores the COSE key as standard base64. Postgres wraps base64 at
-- 76 characters and Better Auth's decoder refuses the newline, so it is
-- stripped. transports goes from a JSON list to a comma list.
INSERT INTO "auth_passkey" ("id", "name", "public_key", "user_id", "credential_id", "counter", "device_type", "backed_up", "transports", "created_at", "aaguid")
SELECT passkey."id"::text, passkey."label", replace(encode(passkey."public_key", 'base64'), E'\n', ''),
	passkey."member_id"::text, passkey."credential_id", passkey."sign_counter", 'multiDevice', false,
	translate(passkey."transports", '[]"', ''), passkey."created_at", NULL
FROM "member_passkey" passkey
WHERE EXISTS (SELECT 1 FROM "member_credential" credential WHERE credential."member_id" = passkey."member_id")
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_oauth_client" ("id", "client_id", "name", "redirect_uris", "token_endpoint_auth_method", "grant_types", "response_types", "scopes", "require_pkce", "disabled", "dpop_bound_access_tokens", "created_at", "updated_at")
SELECT client."id", client."id", client."name", client."redirect_uris", 'none',
	'["authorization_code","refresh_token"]', '["code"]', '["pragma","offline_access"]', true, false, false,
	client."created_at", client."created_at"
FROM "assistant_client" client
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- A migration cannot read OAUTH_ISSUER, so this is production's resource; each
-- instance adds its own stage's row when it starts.
INSERT INTO "auth_oauth_resource" ("id", "identifier", "name", "disabled", "dpop_bound_access_tokens_required", "policy_version", "created_at", "updated_at")
VALUES ('copied:resource:mcp', 'https://pragma-music.fr/mcp', 'pragma', false, false, 1, now(), now())
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Only grants issued under the member's current session epoch are alive; a
-- password change had already ended the others. The refresh token hash is the
-- sha256 hex of the whole family.secret token, which Better Auth computes the
-- same way.
INSERT INTO "auth_oauth_refresh_token" ("id", "token", "client_id", "user_id", "scopes", "resources", "expires_at", "created_at", "auth_time")
SELECT grant_row."id"::text, grant_row."refresh_token_hash", grant_row."client_id", grant_row."member_id"::text,
	'["pragma","offline_access"]', '["https://pragma-music.fr/mcp"]', grant_row."refresh_expires_at",
	grant_row."created_at", grant_row."created_at"
FROM "assistant_grant" grant_row
JOIN "member_credential" credential
	ON credential."member_id" = grant_row."member_id" AND credential."session_epoch" = grant_row."session_epoch"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_oauth_access_token" ("id", "token", "client_id", "user_id", "refresh_id", "scopes", "resources", "expires_at", "created_at")
SELECT 'copied:access:' || grant_row."id"::text, grant_row."access_token_hash", grant_row."client_id",
	grant_row."member_id"::text, grant_row."id"::text, '["pragma","offline_access"]',
	'["https://pragma-music.fr/mcp"]', grant_row."access_expires_at", grant_row."created_at"
FROM "assistant_grant" grant_row
JOIN "member_credential" credential
	ON credential."member_id" = grant_row."member_id" AND credential."session_epoch" = grant_row."session_epoch"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- One consent per member and client, from the newest live grant: Better Auth
-- keeps one, and the Account page lists one connection per consent.
INSERT INTO "auth_oauth_consent" ("id", "client_id", "user_id", "scopes", "resources", "created_at", "updated_at")
SELECT grant_row."id"::text, grant_row."client_id", grant_row."member_id"::text, '["pragma","offline_access"]',
	'["https://pragma-music.fr/mcp"]', grant_row."created_at", grant_row."created_at"
FROM "assistant_grant" grant_row
JOIN "member_credential" credential
	ON credential."member_id" = grant_row."member_id" AND credential."session_epoch" = grant_row."session_epoch"
WHERE NOT EXISTS (
	SELECT 1 FROM "assistant_grant" newer
	WHERE newer."client_id" = grant_row."client_id"
		AND newer."member_id" = grant_row."member_id"
		AND newer."session_epoch" = grant_row."session_epoch"
		AND (newer."created_at" > grant_row."created_at" OR (newer."created_at" = grant_row."created_at" AND newer."id" > grant_row."id"))
)
AND NOT EXISTS (
	SELECT 1 FROM "auth_oauth_consent" consent
	WHERE consent."client_id" = grant_row."client_id" AND consent."user_id" = grant_row."member_id"::text
)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "assistant_grant_use" ("consent_id", "last_used_at")
SELECT consent."id", max(grant_row."last_used_at")
FROM "auth_oauth_consent" consent
JOIN "assistant_grant" grant_row
	ON grant_row."client_id" = consent."client_id" AND grant_row."member_id"::text = consent."user_id"
JOIN "member_credential" credential
	ON credential."member_id" = grant_row."member_id" AND credential."session_epoch" = grant_row."session_epoch"
WHERE grant_row."last_used_at" IS NOT NULL
GROUP BY consent."id"
ON CONFLICT DO NOTHING;
