-- Web Push for runners and followers. push_subscriptions holds one row per device, with the
-- locale its pushes are written in and the account signed in when it subscribed. follows holds
-- the runners a device follows. notification_deliveries holds one row per push sent, inserted
-- before the send so a push goes out once. vapid_key_pair holds the one key pair, made on first use.
CREATE TABLE IF NOT EXISTS "follows" (
	"edition_slug" text NOT NULL,
	"device_id" text NOT NULL,
	"runner_slug" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "follows_edition_slug_device_id_runner_slug_pk" PRIMARY KEY("edition_slug","device_id","runner_slug")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notification_deliveries" (
	"kind" text NOT NULL,
	"subject_key" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "notification_deliveries_kind_subject_key_pk" PRIMARY KEY("kind","subject_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "push_subscriptions" (
	"device_id" text PRIMARY KEY NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"locale" text NOT NULL,
	"account_id" text,
	"wants_shotgun_opening" boolean NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vapid_key_pair" (
	"id" integer PRIMARY KEY NOT NULL,
	"public_key" text NOT NULL,
	"private_key" text NOT NULL
);
