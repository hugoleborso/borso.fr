import { index, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import {
  BOT_LEVELS,
  BOT_STYLES,
  DICE_KINDS,
  EXPANSIONS,
  type GameSettings,
  MAP_LAYOUTS,
  MODES,
  PLAYER_COLOURS,
  SEAT_KINDS,
  type SeatCount,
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
  },
  (table) => [
    primaryKey({ columns: [table.gameCode, table.seatIndex] }),
    index('seat_player_id_idx').on(table.playerId),
  ],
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

export const MINIMUM_POINT_TARGET = 3;
export const MAXIMUM_POINT_TARGET = 20;
export const MINIMUM_RUSH_CLOCK_SECONDS = 20;
export const MAXIMUM_RUSH_CLOCK_SECONDS = 45;
export const MINIMUM_TURN_TIMER_SECONDS = 30;
export const MAXIMUM_TURN_TIMER_SECONDS = 600;
export const MAXIMUM_NICKNAME_LENGTH = 24;
export const MINIMUM_SEAT_COUNT = 2;
export const MAXIMUM_SEAT_COUNT = 6;

const seatCountSchema = z.custom<SeatCount>(
  (value) =>
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MINIMUM_SEAT_COUNT &&
    value <= MAXIMUM_SEAT_COUNT,
);

export const lobbySettingsSchema = z.object({
  mode: z.enum(MODES),
  expansions: z.array(z.enum(EXPANSIONS)).refine((list) => new Set(list).size === list.length),
  dice: z.enum(DICE_KINDS),
  mapLayout: z.enum(MAP_LAYOUTS),
  pointTarget: z.number().int().min(MINIMUM_POINT_TARGET).max(MAXIMUM_POINT_TARGET),
  friendlyBlocker: z.boolean(),
  rushClockSeconds: z
    .number()
    .int()
    .min(MINIMUM_RUSH_CLOCK_SECONDS)
    .max(MAXIMUM_RUSH_CLOCK_SECONDS),
  turnTimerSeconds: z
    .number()
    .int()
    .min(MINIMUM_TURN_TIMER_SECONDS)
    .max(MAXIMUM_TURN_TIMER_SECONDS)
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
});

export type ChangeLobbyInput = z.infer<typeof changeLobbySchema>;

export const joinCodeParamSchema = z.object({ code: z.string().min(1) });

export const replayQuerySchema = z.object({
  revision: z.coerce.number().int().nonnegative().optional(),
});
