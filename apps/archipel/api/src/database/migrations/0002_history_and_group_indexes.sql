DROP INDEX "seat_player_id_idx";--> statement-breakpoint
CREATE INDEX "friend_group_member_player_id_idx" ON "friend_group_member" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "seat_player_id_claimed_at_idx" ON "seat" USING btree ("player_id","claimed_at");