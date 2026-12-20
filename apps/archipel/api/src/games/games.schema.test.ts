import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import type { BotLevel, BotStyle, PlayerColour, SeatKind } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import { gameActionTable, gameTable, seatTable } from './games.schema';

type IsSameType<Left, Right> = [Left] extends [Right]
  ? [Right] extends [Left]
    ? true
    : false
  : false;

type SeatRow = typeof seatTable.$inferSelect;

function primaryKeyColumnsOf(table: PgTable): readonly string[] {
  const config = getTableConfig(table);
  const inline = config.columns.filter((column) => column.primary).map((column) => column.name);
  const composite = config.primaryKeys.flatMap((key) => key.columns.map((column) => column.name));
  return [...inline, ...composite];
}

// @FollowsBlueprint test-pure-unit
describe('the tables a game is stored in', () => {
  it('keys a game on its invite code, so the insert itself claims a free code', () => {
    expect(getTableConfig(gameTable).name).toBe('game');
    expect(primaryKeyColumnsOf(gameTable)).toEqual(['code']);
  });

  it('keys a seat on its game and its index, so two players cannot claim one seat', () => {
    expect(getTableConfig(seatTable).name).toBe('seat');
    expect(primaryKeyColumnsOf(seatTable)).toEqual(['game_code', 'seat_index']);
  });

  it('keys a record on its game and its revision, so two writes cannot take one revision', () => {
    expect(getTableConfig(gameActionTable).name).toBe('game_action');
    expect(primaryKeyColumnsOf(gameActionTable)).toEqual(['game_code', 'revision']);
  });

  it('keeps the server-drawn outcome beside the action it belongs to', () => {
    const names = getTableConfig(gameActionTable).columns.map((column) => column.name);
    expect(names).toEqual(
      expect.arrayContaining(['actor', 'action', 'outcome', 'revision_seen', 'created_at']),
    );
  });

  it('leaves the seat token, the player and the bot fields empty for the seats that have none', () => {
    const nullable = getTableConfig(seatTable)
      .columns.filter((column) => !column.notNull)
      .map((column) => column.name);
    expect(nullable).toEqual(['player_id', 'token_hash', 'bot_level', 'bot_style']);
  });

  it('reads each closed column back as the domain list it was written from', () => {
    const typedColumns: readonly true[] = [
      true satisfies IsSameType<(typeof gameTable.$inferSelect)['status'], GameStatus>,
      true satisfies IsSameType<SeatRow['kind'], SeatKind>,
      true satisfies IsSameType<SeatRow['colour'], PlayerColour>,
      true satisfies IsSameType<SeatRow['botLevel'], BotLevel | null>,
      true satisfies IsSameType<SeatRow['botStyle'], BotStyle | null>,
    ];
    expect(typedColumns).toHaveLength(5);
  });

  it('declares no foreign key, which Aurora DSQL refuses', () => {
    for (const table of [gameTable, seatTable, gameActionTable]) {
      expect(getTableConfig(table).foreignKeys).toEqual([]);
    }
  });
});
