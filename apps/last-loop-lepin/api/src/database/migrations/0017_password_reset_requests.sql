CREATE TABLE "password_reset_requests" (
	"email" text PRIMARY KEY NOT NULL,
	"attempt_count" integer NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL
);
