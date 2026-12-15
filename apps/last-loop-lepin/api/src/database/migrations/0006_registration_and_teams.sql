-- The 2027 registration. One shotgun click is one shotgun_requests row, ranked on read.
-- edition_participant_claims holds one place per person per edition, payment_reference_claims
-- one reference per request, team_members one account per slot of a relay team. Each rule
-- is a primary key, since DSQL builds other indexes asynchronously. waiver_acceptances keeps
-- the version and hash of the text each person accepted. runners gains the kind, the account
-- and the team of a runner created when an organiser marks a bib paid.
CREATE TABLE IF NOT EXISTS "edition_participant_claims" (
	"edition_slug" text NOT NULL,
	"account_id" text NOT NULL,
	"role" text NOT NULL,
	"shotgun_request_id" text NOT NULL,
	"team_id" text,
	CONSTRAINT "edition_participant_claims_edition_slug_account_id_pk" PRIMARY KEY("edition_slug","account_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payment_reference_claims" (
	"reference" text PRIMARY KEY NOT NULL,
	"shotgun_request_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "shotgun_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"edition_slug" text NOT NULL,
	"account_id" text NOT NULL,
	"kind" text NOT NULL,
	"team_id" text,
	"requested_at" timestamp with time zone NOT NULL,
	"holding_since" timestamp with time zone,
	"expired_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	"payment_method" text NOT NULL,
	"payment_reference" text NOT NULL,
	"payment_status" text NOT NULL,
	"transfer_declared_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"paid_by_account_id" text,
	"refunded_at" timestamp with time zone,
	"refunded_by_account_id" text,
	"runner_slug" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "team_members" (
	"team_id" text NOT NULL,
	"slot_index" integer NOT NULL,
	"account_id" text NOT NULL,
	"joined_at" timestamp with time zone NOT NULL,
	CONSTRAINT "team_members_team_id_slot_index_pk" PRIMARY KEY("team_id","slot_index")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "teams" (
	"id" text PRIMARY KEY NOT NULL,
	"edition_slug" text NOT NULL,
	"name" text NOT NULL,
	"captain_account_id" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "waiver_acceptances" (
	"edition_slug" text NOT NULL,
	"account_id" text NOT NULL,
	"text_version" text NOT NULL,
	"text_sha256" text NOT NULL,
	"accepted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "waiver_acceptances_edition_slug_account_id_pk" PRIMARY KEY("edition_slug","account_id")
);
--> statement-breakpoint
ALTER TABLE "runners" ADD COLUMN IF NOT EXISTS "kind" text;
--> statement-breakpoint
ALTER TABLE "runners" ADD COLUMN IF NOT EXISTS "account_id" text;
--> statement-breakpoint
ALTER TABLE "runners" ADD COLUMN IF NOT EXISTS "team_id" text;