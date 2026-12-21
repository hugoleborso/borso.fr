import { index, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';
import { z } from 'zod';

function moment(name: string) {
  return timestamp(name, { withTimezone: true, mode: 'date' });
}

// @FollowsBlueprint schema-identity-free-of-database-constraints
export const friendGroupTable = pgTable('friend_group', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: moment('created_at').notNull(),
});

export const friendGroupMemberTable = pgTable(
  'friend_group_member',
  {
    groupId: text('group_id').notNull(),
    playerId: text('player_id').notNull(),
    joinedAt: moment('joined_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.playerId] }),
    index('friend_group_member_player_id_idx').on(table.playerId),
  ],
);

export const createGroupSchema = z.object({
  name: z.string().trim().min(1).max(MAXIMUM_GROUP_NAME_LENGTH),
  fromGame: z.string().min(1).optional(),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;

export const groupParamSchema = z.object({ id: z.uuid() });
