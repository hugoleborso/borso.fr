import { pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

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
  (table) => [primaryKey({ columns: [table.groupId, table.playerId] })],
);
