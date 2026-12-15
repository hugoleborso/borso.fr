-- A payment reference is drawn when an account claims a click, not at a signed-out click, so
-- shotgun_requests.payment_reference is null while a click is unclaimed. DSQL cannot drop a NOT
-- NULL, and no production deploy has created shotgun_requests yet (0006 ships with it), so the
-- table is dropped and created again, as 0011 did, and the claim rows that pointed at it go too.
DROP TABLE IF EXISTS "shotgun_requests";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "shotgun_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"edition_slug" text NOT NULL,
	"account_id" text,
	"claim_token_sha256" text,
	"claim_deadline" timestamp with time zone,
	"pending_team_name" text,
	"kind" text NOT NULL,
	"team_id" text,
	"requested_at" timestamp with time zone NOT NULL,
	"holding_since" timestamp with time zone,
	"expired_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	"payment_method" text NOT NULL,
	"payment_reference" text,
	"payment_status" text NOT NULL,
	"transfer_declared_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"paid_by_account_id" text,
	"paid_amount_cents" integer,
	"refunded_at" timestamp with time zone,
	"refunded_by_account_id" text,
	"runner_slug" text
);
--> statement-breakpoint
DELETE FROM "edition_participant_claims";
--> statement-breakpoint
DELETE FROM "payment_reference_claims";
--> statement-breakpoint
DELETE FROM "team_members";
--> statement-breakpoint
DELETE FROM "teams";
