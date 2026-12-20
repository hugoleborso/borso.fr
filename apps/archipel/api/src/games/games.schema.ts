import { index, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { BOT_LEVELS, BOT_STYLES, PLAYER_COLOURS, SEAT_KINDS } from '@domain/game-settings.types';
import { GAME_STATUSES } from '@domain/game-state.types';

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
