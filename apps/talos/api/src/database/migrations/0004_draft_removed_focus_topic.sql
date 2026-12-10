ALTER TABLE "memory_draft" ADD COLUMN IF NOT EXISTS "removed" boolean;--> statement-breakpoint
ALTER TABLE "memory_focus_item" ADD COLUMN IF NOT EXISTS "topic" text;
