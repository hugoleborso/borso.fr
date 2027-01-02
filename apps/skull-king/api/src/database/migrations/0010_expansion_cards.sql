ALTER TABLE "game" ADD COLUMN "has_expansion" boolean;--> statement-breakpoint
ALTER TABLE "round_entry" ADD COLUMN "expansion_eight" integer;--> statement-breakpoint
ALTER TABLE "round_entry" ADD COLUMN "expansion_seven" integer;--> statement-breakpoint
ALTER TABLE "round_entry" ADD COLUMN "first_mate_captured" integer;--> statement-breakpoint
ALTER TABLE "round_entry" ADD COLUMN "sea_monster_by_davy_jones" integer;