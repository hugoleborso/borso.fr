-- Google accounts replace the shared admin PIN. accounts holds one row per
-- Google subject, account_sessions the opaque ids of the lastloop_session
-- cookie, edition_settings the organiser list and the 2027 edition settings.
-- loop_punches.recorded_by_account_id names the organiser who last wrote a punch.
-- The PIN hash, its sessions and its rate-limit rows are dropped with their tables.
CREATE TABLE IF NOT EXISTS "account_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"display_name" text NOT NULL,
	"birth_date" text,
	"emergency_contact_name" text,
	"emergency_contact_phone" text,
	"phone" text,
	"licence_or_pps_number" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "edition_settings" (
	"edition_slug" text PRIMARY KEY NOT NULL,
	"organiser_emails" text NOT NULL,
	"shotgun_opens_at" timestamp with time zone,
	"solo_seats" integer DEFAULT 50 NOT NULL,
	"relay_seats" integer DEFAULT 0 NOT NULL,
	"relay_team_size" integer DEFAULT 4 NOT NULL,
	"price_cents" integer,
	"payee_iban" text,
	"wero_handle" text,
	"whatsapp_url" text,
	"requires_licence_or_pps" boolean DEFAULT false NOT NULL,
	"stations" text DEFAULT '[]' NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"updated_by_account_id" text
);
--> statement-breakpoint
DROP TABLE IF EXISTS "admin_credentials";
--> statement-breakpoint
DROP TABLE IF EXISTS "admin_sessions";
--> statement-breakpoint
DROP TABLE IF EXISTS "auth_attempts";
--> statement-breakpoint
ALTER TABLE "loop_punches" ADD COLUMN IF NOT EXISTS "recorded_by_account_id" text;
