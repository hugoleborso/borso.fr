import { index, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import {
  BOT_LEVELS,
  BOT_STYLES,
  DICE_KINDS,
  EXPANSIONS,
  type GameSettings,
  MAP_LAYOUTS,
  MAXIMUM_NICKNAME_LENGTH,
  MODES,
  PLAYER_COLOURS,
  POINT_TARGET_BOUNDS,
  RUSH_CLOCK_BOUNDS,
  SEAT_COUNT_BOUNDS,
  SEAT_KINDS,
  type SeatCount,
  TURN_TIMER_BOUNDS,
} from '@domain/game-settings.types';
import { GAME_STATUSES } from '@domain/game-state.types';
import { z } from 'zod';

function moment(name: string) {
  return timestamp(name, { withTimezone: true, mode: 'date' });
}

// @FollowsBlueprint schema-identity-free-of-database-constraints
export const gameTable = pgTable(
  'game',
  {
    code: text('code').primaryKey(),
    settings: text('settings').notNull(),
    mapSeed: text('map_seed').notNull(),
    status: text('status', { enum: GAME_STATUSES }).notNull(),
    revision: integer('revision').notNull(),
    snapshot: text('snapshot').notNull(),
    groupId: text('group_id'),
    hostSeat: integer('host_seat').notNull(),
    rematchCode: text('rematch_code'),
    createdAt: moment('created_at').notNull(),
    finishedAt: moment('finished_at'),
    closedAt: moment('closed_at'),
  },
  (table) => [index('game_group_id_idx').on(table.groupId)],
);

export const seatTable = pgTable(
  'seat',
  {
    gameCode: text('game_code').notNull(),
    seatIndex: integer('seat_index').notNull(),
    kind: text('kind', { enum: SEAT_KINDS }).notNull(),
    playerId: text('player_id'),
    tokenHash: text('token_hash'),
    nickname: text('nickname').notNull(),
    colour: text('colour', { enum: PLAYER_COLOURS }).notNull(),
    botLevel: text('bot_level', { enum: BOT_LEVELS }),
    botStyle: text('bot_style', { enum: BOT_STYLES }),
    claimedAt: moment('claimed_at').notNull(),
    readyAt: moment('ready_at'),
  },
  (table) => [
    primaryKey({ columns: [table.gameCode, table.seatIndex] }),
    index('seat_player_id_claimed_at_idx').on(table.playerId, table.claimedAt),
  ],
);

export const seatTokenTable = pgTable(
  'seat_token',
  {
    gameCode: text('game_code').notNull(),
    tokenHash: text('token_hash').notNull(),
    seatIndex: integer('seat_index').notNull(),
    issuedAt: moment('issued_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.gameCode, table.tokenHash] })],
);

export const seatDepartureTable = pgTable(
  'seat_departure',
  {
    gameCode: text('game_code').notNull(),
    seatIndex: integer('seat_index').notNull(),
    kind: text('kind', { enum: SEAT_KINDS }).notNull(),
    playerId: text('player_id'),
    tokenHash: text('token_hash'),
    nickname: text('nickname').notNull(),
    colour: text('colour', { enum: PLAYER_COLOURS }).notNull(),
    botLevel: text('bot_level', { enum: BOT_LEVELS }),
    botStyle: text('bot_style', { enum: BOT_STYLES }),
    claimedAt: moment('claimed_at').notNull(),
    readyAt: moment('ready_at'),
    leftAt: moment('left_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.gameCode, table.seatIndex, table.claimedAt] })],
);

export const gameActionTable = pgTable(
  'game_action',
  {
    gameCode: text('game_code').notNull(),
    revision: integer('revision').notNull(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    outcome: text('outcome'),
    revisionSeen: integer('revision_seen').notNull(),
    createdAt: moment('created_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.gameCode, table.revision] })],
);

export const seatCountSchema = z.custom<SeatCount>(
  (value) =>
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= SEAT_COUNT_BOUNDS.minimum &&
    value <= SEAT_COUNT_BOUNDS.maximum,
);

export const lobbySettingsSchema = z.object({
  mode: z.enum(MODES),
  expansions: z.array(z.enum(EXPANSIONS)).refine((list) => new Set(list).size === list.length),
  dice: z.enum(DICE_KINDS),
  mapLayout: z.enum(MAP_LAYOUTS),
  pointTarget: z.number().int().min(POINT_TARGET_BOUNDS.minimum).max(POINT_TARGET_BOUNDS.maximum),
  friendlyBlocker: z.boolean(),
  rushClockSeconds: z.number().int().min(RUSH_CLOCK_BOUNDS.minimum).max(RUSH_CLOCK_BOUNDS.maximum),
  turnTimerSeconds: z
    .number()
    .int()
    .min(TURN_TIMER_BOUNDS.minimum)
    .max(TURN_TIMER_BOUNDS.maximum)
    .nullable(),
  seatCount: seatCountSchema,
});

const anyStoredPointTargetSchema = z.number().int().positive();

export const storedSettingsSchema: z.ZodType<GameSettings> = lobbySettingsSchema.extend({
  pointTarget: anyStoredPointTargetSchema,
  mapSeed: z.string(),
});

const nicknameSchema = z.string().trim().min(1).max(MAXIMUM_NICKNAME_LENGTH);
const seatIndexSchema = z.number().int().nonnegative();

export const botSeatSchema = z.object({
  seat: seatIndexSchema,
  level: z.enum(BOT_LEVELS),
  style: z.enum(BOT_STYLES),
});

export type BotSeatInput = z.infer<typeof botSeatSchema>;

export const createGameSchema = z.object({
  nickname: nicknameSchema,
  settings: lobbySettingsSchema,
  bots: z.array(botSeatSchema).default([]),
});

export type CreateGameInput = z.infer<typeof createGameSchema>;

export const joinGameSchema = z.object({ nickname: nicknameSchema });

export type JoinGameInput = z.infer<typeof joinGameSchema>;

export const changeLobbySchema = z.object({
  settings: lobbySettingsSchema.optional(),
  bots: z.array(botSeatSchema).optional(),
  colour: z.enum(PLAYER_COLOURS).optional(),
  ready: z.boolean().optional(),
});

export type ChangeLobbyInput = z.infer<typeof changeLobbySchema>;

export const joinCodeParamSchema = z.object({ code: z.string().min(1) });

export const replayQuerySchema = z.object({
  revision: z.coerce.number().int().nonnegative().optional(),
});
