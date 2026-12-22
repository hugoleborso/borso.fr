import { index, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

function moment(name: string) {
  return timestamp(name, { withTimezone: true, mode: 'date' });
}

// @FollowsBlueprint schema-identity-free-of-database-constraints
export const socketConnectionTable = pgTable(
  'socket_connection',
  {
    connectionId: text('connection_id').primaryKey(),
    gameCode: text('game_code').notNull(),
    seatIndex: integer('seat_index'),
    connectedAt: moment('connected_at').notNull(),
    disconnectedAt: moment('disconnected_at'),
  },
  (table) => [index('socket_connection_game_code_idx').on(table.gameCode)],
);

export const seatAbsenceTable = pgTable(
  'seat_absence',
  {
    gameCode: text('game_code').notNull(),
    seatIndex: integer('seat_index').notNull(),
    since: moment('since').notNull(),
    endedAt: moment('ended_at'),
  },
  (table) => [primaryKey({ columns: [table.gameCode, table.seatIndex, table.since] })],
);
