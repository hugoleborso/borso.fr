-- A gear item can stand on the 3D stage of its concert's Gear page.
-- is_installed says it is in its place and plugged in. stage_object names the
-- object of the scene it is (STAGE_OBJECTS in domain/stage-plot.core.ts).
-- model, placement and note are the band's own words about it.
--
-- All five stay nullable forever: DSQL accepts ADD COLUMN with no constraint
-- clause only. A null is_installed reads as not installed, so the items added
-- before this migration need no backfill.
ALTER TABLE "gear_item" ADD COLUMN IF NOT EXISTS "is_installed" boolean;
--> statement-breakpoint
ALTER TABLE "gear_item" ADD COLUMN IF NOT EXISTS "stage_object" text;
--> statement-breakpoint
ALTER TABLE "gear_item" ADD COLUMN IF NOT EXISTS "model" text;
--> statement-breakpoint
ALTER TABLE "gear_item" ADD COLUMN IF NOT EXISTS "placement" text;
--> statement-breakpoint
ALTER TABLE "gear_item" ADD COLUMN IF NOT EXISTS "note" text;
