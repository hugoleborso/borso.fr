INSERT INTO "auth_user" ("id", "name", "login", "email_verified", "created_at", "updated_at") VALUES ('owner', 'owner', 'owner', false, now(), now()) ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_passkey" ("id", "name", "public_key", "user_id", "credential_id", "counter", "device_type", "backed_up", "transports", "created_at", "aaguid") SELECT "id"::text, NULL, replace(encode("public_key", 'base64'), E'\n', ''), 'owner', "credential_id", "sign_counter", 'multiDevice', false, translate("transports", '[]"', ''), "created_at", NULL FROM "passkey" ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_oauth_client" ("id", "client_id", "name", "redirect_uris", "token_endpoint_auth_method", "grant_types", "response_types", "scopes", "require_pkce", "disabled", "dpop_bound_access_tokens", "created_at", "updated_at") SELECT "id", "id", "name", "redirect_uris", 'none', '["authorization_code","refresh_token"]', '["code"]', '["talos","offline_access"]', true, false, false, "registered_at", "registered_at" FROM "oauth_client" ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_oauth_resource" ("id", "identifier", "name", "disabled", "dpop_bound_access_tokens_required", "policy_version", "created_at", "updated_at") VALUES ('copied:resource:mcp', 'https://talos.borso.fr/mcp', 'talos', false, false, 1, now(), now()) ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_oauth_refresh_token" ("id", "token", "client_id", "user_id", "scopes", "resources", "expires_at", "created_at", "auth_time") SELECT "id"::text, "refresh_token_hash", "client_id", 'owner', '["talos","offline_access"]', '["https://talos.borso.fr/mcp"]', "refresh_expires_at", "created_at", "created_at" FROM "oauth_grant" ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_oauth_access_token" ("id", "token", "client_id", "user_id", "refresh_id", "scopes", "resources", "expires_at", "created_at") SELECT 'copied:access:' || "id"::text, "access_token_hash", "client_id", 'owner', "id"::text, '["talos","offline_access"]', '["https://talos.borso.fr/mcp"]', "access_expires_at", "created_at" FROM "oauth_grant" ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth_oauth_consent" ("id", "client_id", "user_id", "scopes", "resources", "created_at", "updated_at") SELECT "id"::text, "client_id", 'owner', '["talos","offline_access"]', '["https://talos.borso.fr/mcp"]', "created_at", "created_at" FROM "oauth_grant" ON CONFLICT DO NOTHING;
