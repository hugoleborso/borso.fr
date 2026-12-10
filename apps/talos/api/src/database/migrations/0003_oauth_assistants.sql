CREATE TABLE "oauth_authorization_code" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"redirect_uri" text NOT NULL,
	"code_challenge" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_client" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"redirect_uris" text NOT NULL,
	"registered_at" timestamp with time zone NOT NULL,
	"registered_from" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_grant" (
	"id" uuid PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"access_token_hash" text NOT NULL,
	"access_expires_at" timestamp with time zone NOT NULL,
	"refresh_token_hash" text NOT NULL,
	"refresh_family" text NOT NULL,
	"refresh_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"last_used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_grant_access_token_hash_unique" ON "oauth_grant" USING btree ("access_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_grant_refresh_token_hash_unique" ON "oauth_grant" USING btree ("refresh_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_grant_refresh_family_unique" ON "oauth_grant" USING btree ("refresh_family");