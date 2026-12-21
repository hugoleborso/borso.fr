import { and, desc, eq, inArray, lt, or } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { gameTable, seatTable, storedSettingsSchema } from '../games/games.schema';
import type { PlayedGame, PlayedSeat, TableSeat } from './history-entry.core';
import type { HistoryCursor } from './history.types';

// @FollowsBlueprint repository-query
export async function listPlayedSeats(
  playerId: string,
  cursor: HistoryCursor | null,
  limit: number,
): Promise<PlayedSeat[]> {
  const isOwnSeat = eq(seatTable.playerId, playerId);
  const isOlder =
    cursor === null
      ? undefined
      : or(
          lt(seatTable.claimedAt, cursor.claimedAt),
          and(eq(seatTable.claimedAt, cursor.claimedAt), lt(seatTable.gameCode, cursor.gameCode)),
        );
  return await getDatabase()
    .select({
      gameCode: seatTable.gameCode,
      seatIndex: seatTable.seatIndex,
      claimedAt: seatTable.claimedAt,
    })
    .from(seatTable)
    .where(isOlder === undefined ? isOwnSeat : and(isOwnSeat, isOlder))
    .orderBy(desc(seatTable.claimedAt), desc(seatTable.gameCode))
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
    })
    .from(seatTable)
    .where(inArray(seatTable.gameCode, [...codes]));
}
