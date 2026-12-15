-- A shotgun click is recorded before the sign-in, so shotgun_requests.account_id is null until a
-- signed-in account claims the click with the token its browser keeps. claim_token_sha256 holds
-- the token's hash, claim_deadline the moment an unclaimed click is lost, pending_team_name a relay
-- click's team name until the claim creates the team. DSQL cannot drop a NOT NULL, and no
-- production deploy has created shotgun_requests before this migration (0006 ships with it), so
-- the table is dropped and created again. The claim rows that pointed at the dropped requests go
-- with it; in production all of these tables are still empty.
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
	"payment_reference" text NOT NULL,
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
