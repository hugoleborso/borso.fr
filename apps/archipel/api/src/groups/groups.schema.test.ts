import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { friendGroupMemberTable, friendGroupTable } from './groups.schema';

// @FollowsBlueprint test-pure-unit
describe('the tables a friend group is stored in', () => {
  it('keys a group on its own id', () => {
    const config = getTableConfig(friendGroupTable);
    expect(config.name).toBe('friend_group');
    expect(config.columns.filter((column) => column.primary).map((column) => column.name)).toEqual([
      'id',
    ]);
  });

  it('keys a membership on its group and player, so a player joins a group once', () => {
    const config = getTableConfig(friendGroupMemberTable);
    expect(config.name).toBe('friend_group_member');
    expect(config.primaryKeys.flatMap((key) => key.columns.map((column) => column.name))).toEqual([
      'group_id',
      'player_id',
    ]);
  });
});
