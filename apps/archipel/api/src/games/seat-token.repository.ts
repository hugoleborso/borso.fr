import type { SeatIndex } from '@domain/game-settings.types';
import { and, asc, eq } from 'drizzle-orm';
import type { DatabaseExecutor } from '../database/client';
import { seatTable, seatTokenTable } from './games.schema';

type SeatRow = typeof seatTable.$inferSelect;

// @FollowsBlueprint repository-query
export async function issueSeatToken(
  executor: DatabaseExecutor,
  seat: typeof seatTokenTable.$inferInsert,
): Promise<void> {
  await executor.insert(seatTokenTable).values(seat);
}

export async function copySeatTokens(
  executor: DatabaseExecutor,
  finishedCode: string,
  rematchCode: string,
): Promise<void> {
  const issued = await executor
    .select()
    .from(seatTokenTable)
    .where(eq(seatTokenTable.gameCode, finishedCode));
  if (issued.length === 0) return;
  await executor
    .insert(seatTokenTable)
    .values(issued.map((token) => ({ ...token, gameCode: rematchCode })));
}

export async function findSeatOfPlayer(
  executor: DatabaseExecutor,
  code: string,
  playerId: string,
): Promise<SeatRow | null> {
  const [row] = await executor
    .select()
    .from(seatTable)
    .where(and(eq(seatTable.gameCode, code), eq(seatTable.playerId, playerId)))
    .orderBy(asc(seatTable.seatIndex))
    .limit(1);
  return row ?? null;
}

export async function findSeatByTokenHash(
  executor: DatabaseExecutor,
  code: string,
  tokenHash: string,
): Promise<SeatRow | null> {
  const [claimed] = await executor
    .select()
    .from(seatTable)
    .where(and(eq(seatTable.gameCode, code), eq(seatTable.tokenHash, tokenHash)))
    .limit(1);
  if (claimed !== undefined) return claimed;
  const [issued] = await executor
    .select({ seat: seatTable })
    .from(seatTokenTable)
    .innerJoin(
      seatTable,
      and(
        eq(seatTable.gameCode, seatTokenTable.gameCode),
        eq(seatTable.seatIndex, seatTokenTable.seatIndex),
      ),
    )
    .where(and(eq(seatTokenTable.gameCode, code), eq(seatTokenTable.tokenHash, tokenHash)))
    .limit(1);
  return issued?.seat ?? null;
}

export async function dropSeatTokens(
  executor: DatabaseExecutor,
  seat: { readonly gameCode: string; readonly seatIndex: SeatIndex },
): Promise<void> {
  await executor
    .delete(seatTokenTable)
    .where(
      and(eq(seatTokenTable.gameCode, seat.gameCode), eq(seatTokenTable.seatIndex, seat.seatIndex)),
    );
}
