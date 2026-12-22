import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  createGroupSchema,
  friendGroupMemberTable,
  friendGroupTable,
  groupParamSchema,
} from './groups.schema';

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

describe('the inputs of the group routes', () => {
  it('names a group with trimmed text of one to forty characters', () => {
    expect(createGroupSchema.parse({ name: '  Famille  ' })).toStrictEqual({ name: 'Famille' });
    expect(createGroupSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: 'a'.repeat(41) }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: 'a'.repeat(40) }).success).toBe(true);
  });

  it('keeps the game a group is made from when one is named', () => {
    expect(createGroupSchema.parse({ name: 'Famille', fromGame: 'ABCDE' }).fromGame).toBe('ABCDE');
    expect(createGroupSchema.safeParse({ name: 'Famille', fromGame: '' }).success).toBe(false);
  });

  it('reads a group by its uuid only', () => {
    expect(groupParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
    expect(groupParamSchema.safeParse({ id: '6f1c2b8e-4d3a-4f5b-9c7d-1e2f3a4b5c6d' }).success).toBe(
      true,
    );
  });
});
