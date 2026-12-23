CREATE TABLE "task" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"detail" text,
	"limit_kind" text NOT NULL,
	"proposed_by" text NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_vote" (
	"task_id" uuid NOT NULL,
	"admin_id" text NOT NULL,
	"kind" text NOT NULL,
	"points" integer,
	"cast_at" timestamp with time zone NOT NULL,
	CONSTRAINT "task_vote_task_id_admin_id_pk" PRIMARY KEY("task_id","admin_id")
);
