import { and, desc, eq, inArray, isNull, lt, or, type SQL, sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { gameTable, seatTable, storedSettingsSchema } from '../games/games.schema';
import type { PlayedGame, PlayedSeat, TableSeat } from './history-entry.core';
import type { HistoryCursor } from './history.types';

function composePlayedBefore(playedAt: SQL<Date>, cursor: HistoryCursor): SQL | undefined {
  const typedCursorMoment = sql`${cursor.playedAt.toISOString()}::timestamptz`;
  return or(
    lt(playedAt, typedCursorMoment),
    and(eq(playedAt, typedCursorMoment), lt(seatTable.gameCode, cursor.gameCode)),
  );
}

// @FollowsBlueprint repository-query
export async function listPlayedSeats(
  playerId: string,
  cursor: HistoryCursor | null,
  limit: number,
): Promise<PlayedSeat[]> {
  const playedAt = sql<Date>`coalesce(${gameTable.finishedAt}, ${gameTable.createdAt})`.mapWith(
    gameTable.createdAt,
  );
  const firstSeat = sql<number>`min(${seatTable.seatIndex})`.mapWith(seatTable.seatIndex);
  const isOwnSeat = eq(seatTable.playerId, playerId);
  const isOlder = cursor === null ? undefined : composePlayedBefore(playedAt, cursor);
  return await getDatabase()
    .select({ gameCode: seatTable.gameCode, seatIndex: firstSeat, playedAt })
    .from(seatTable)
    .innerJoin(gameTable, eq(gameTable.code, seatTable.gameCode))
    .where(and(isOwnSeat, isNull(gameTable.closedAt), isOlder))
    .groupBy(seatTable.gameCode, gameTable.finishedAt, gameTable.createdAt)
    .orderBy(desc(playedAt), desc(seatTable.gameCode))
    .limit(limit);
}

export async function listPlayedGames(codes: readonly string[]): Promise<PlayedGame[]> {
  if (codes.length === 0) return [];
  const rows = await getDatabase()
    .select({
      code: gameTable.code,
      status: gameTable.status,
      settings: gameTable.settings,
      snapshot: gameTable.snapshot,
      groupId: gameTable.groupId,
      createdAt: gameTable.createdAt,
      finishedAt: gameTable.finishedAt,
    })
    .from(gameTable)
    .where(inArray(gameTable.code, [...codes]));
  return rows.map((row) => {
    const settings: unknown = JSON.parse(row.settings);
    return { ...row, settings: storedSettingsSchema.parse(settings) };
  });
}

export async function listTableSeats(codes: readonly string[]): Promise<TableSeat[]> {
  if (codes.length === 0) return [];
  return await getDatabase()
    .select({
      gameCode: seatTable.gameCode,
      seatIndex: seatTable.seatIndex,
      kind: seatTable.kind,
      nickname: seatTable.nickname,
      colour: seatTable.colour,
      botLevel: seatTable.botLevel,
    })
    .from(seatTable)
    .where(inArray(seatTable.gameCode, [...codes]));
}
