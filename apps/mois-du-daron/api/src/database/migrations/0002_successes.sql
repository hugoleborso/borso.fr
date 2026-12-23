CREATE TABLE "member_task" (
	"task_id" uuid NOT NULL,
	"member_id" text NOT NULL,
	"touched_at" timestamp with time zone NOT NULL,
	CONSTRAINT "member_task_task_id_member_id_pk" PRIMARY KEY("task_id","member_id")
);
--> statement-breakpoint
CREATE TABLE "success" (
	"id" uuid PRIMARY KEY NOT NULL,
	"task_id" uuid NOT NULL,
	"member_id" text NOT NULL,
	"declared_at" timestamp with time zone NOT NULL,
	"proof_key" text,
	"is_proof_admins_only" boolean NOT NULL,
	"refused_at" timestamp with time zone,
	"refused_by" text,
	"refusal_reason" text
);
