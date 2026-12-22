import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import type { BotLevel, BotStyle, PlayerColour, SeatKind } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import {
  changeLobbySchema,
  createGameSchema,
  gameActionTable,
  gameTable,
  lobbySettingsSchema,
  replayQuerySchema,
  seatDepartureTable,
  seatTable,
  seatTokenTable,
  storedSettingsSchema,
} from './games.schema';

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

  it('keys an issued seat token on its game and its hash, so one seat can hold several', () => {
    expect(getTableConfig(seatTokenTable).name).toBe('seat_token');
    expect(primaryKeyColumnsOf(seatTokenTable)).toEqual(['game_code', 'token_hash']);
    expect(getTableConfig(seatTokenTable).columns.every((column) => column.notNull)).toBe(true);
  });

  it('keys a seat departure on its game, its index and its claim, so every past holder of a freed seat is kept', () => {
    expect(getTableConfig(seatDepartureTable).name).toBe('seat_departure');
    expect(primaryKeyColumnsOf(seatDepartureTable)).toEqual([
      'game_code',
      'seat_index',
      'claimed_at',
    ]);
    const leftAt = getTableConfig(seatDepartureTable).columns.find(
      (column) => column.name === 'left_at',
    );
    expect(leftAt?.notNull).toBe(true);
  });

  it('closes a game with a date it leaves empty while the game is open, so a closed lobby is kept', () => {
    const closedAt = getTableConfig(gameTable).columns.find(
      (column) => column.name === 'closed_at',
    );
    expect(closedAt?.notNull).toBe(false);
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

  it('leaves the seat token, the player, the bot fields and the ready moment empty for the seats that have none', () => {
    const nullable = getTableConfig(seatTable)
      .columns.filter((column) => !column.notNull)
      .map((column) => column.name);
    expect(nullable).toEqual(['player_id', 'token_hash', 'bot_level', 'bot_style', 'ready_at']);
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

const LOBBY_SETTINGS = {
  mode: 'classic',
  expansions: ['sea'],
  dice: 'balanced',
  mapLayout: 'standard',
  pointTarget: 10,
  friendlyBlocker: true,
  rushClockSeconds: 30,
  turnTimerSeconds: null,
  seatCount: 4,
} as const;

describe('the lobby settings a host may choose', () => {
  it('accepts settings inside every range', () => {
    expect(lobbySettingsSchema.parse(LOBBY_SETTINGS)).toStrictEqual(LOBBY_SETTINGS);
  });

  it.each([2, 6])('accepts %i seats', (seatCount) => {
    expect(lobbySettingsSchema.safeParse({ ...LOBBY_SETTINGS, seatCount }).success).toBe(true);
  });

  it.each([1, 7, 2.5, '4'])('refuses %s seats', (seatCount) => {
    expect(lobbySettingsSchema.safeParse({ ...LOBBY_SETTINGS, seatCount }).success).toBe(false);
  });

  it('refuses one expansion named twice', () => {
    const twice = { ...LOBBY_SETTINGS, expansions: ['sea', 'sea'] };
    expect(lobbySettingsSchema.safeParse(twice).success).toBe(false);
  });

  it('refuses a point target or a turn timer outside its range', () => {
    expect(lobbySettingsSchema.safeParse({ ...LOBBY_SETTINGS, pointTarget: 2 }).success).toBe(
      false,
    );
    expect(lobbySettingsSchema.safeParse({ ...LOBBY_SETTINGS, turnTimerSeconds: 29 }).success).toBe(
      false,
    );
  });

  it('reads a stored game back whatever point target it holds', () => {
    const stored = { ...LOBBY_SETTINGS, pointTarget: 2, mapSeed: 'seed' };
    expect(storedSettingsSchema.parse(stored)).toStrictEqual(stored);
  });
});

describe('the lobby request bodies', () => {
  it('trims a nickname, refuses an empty one and seats no bot by default', () => {
    expect(createGameSchema.parse({ nickname: ' Ada ', settings: LOBBY_SETTINGS })).toStrictEqual({
      nickname: 'Ada',
      settings: LOBBY_SETTINGS,
      bots: [],
    });
    expect(createGameSchema.safeParse({ nickname: ' ', settings: LOBBY_SETTINGS }).success).toBe(
      false,
    );
  });

  it('takes a lobby change of any one part and a replay revision from the query', () => {
    expect(changeLobbySchema.parse({ colour: 'green' })).toStrictEqual({ colour: 'green' });
    expect(replayQuerySchema.parse({ revision: '4' })).toStrictEqual({ revision: 4 });
    expect(replayQuerySchema.parse({})).toStrictEqual({});
  });
});
