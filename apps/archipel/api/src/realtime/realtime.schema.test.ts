import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { seatAbsenceTable, socketConnectionTable } from './realtime.schema';

// @FollowsBlueprint test-pure-unit
describe('the tables the open sockets and the absent seats land in', () => {
  it('keys a connection on the identifier API Gateway gave it', () => {
    const config = getTableConfig(socketConnectionTable);
    expect(config.name).toBe('socket_connection');
    expect(config.columns.filter((column) => column.primary).map((column) => column.name)).toEqual([
      'connection_id',
    ]);
  });

  it('leaves the seat of a spectator connection empty', () => {
    const seatColumn = getTableConfig(socketConnectionTable).columns.find(
      (column) => column.name === 'seat_index',
    );
    expect(seatColumn?.notNull).toBe(false);
  });

  it('keys an absence on its game, seat and start, so every absence of a seat is kept', () => {
    const config = getTableConfig(seatAbsenceTable);
    expect(config.name).toBe('seat_absence');
    expect(config.primaryKeys.flatMap((key) => key.columns.map((column) => column.name))).toEqual([
      'game_code',
      'seat_index',
      'since',
    ]);
  });

  it('closes an absence and a connection with a date, so neither row is deleted', () => {
    const closingColumns = [
      getTableConfig(seatAbsenceTable).columns.find((column) => column.name === 'ended_at'),
      getTableConfig(socketConnectionTable).columns.find(
        (column) => column.name === 'disconnected_at',
      ),
    ];
    expect(closingColumns.map((column) => column?.notNull)).toEqual([false, false]);
  });
});
