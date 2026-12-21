import type { SeatIndex } from '@domain/game-settings.types';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { gameTable, seatTable } from '../games/games.schema';
import type { SeatClaim, TableFacts } from './presence.core';
import { seatAbsenceTable, socketConnectionTable } from './realtime.schema';

export type SocketConnectionRow = typeof socketConnectionTable.$inferSelect;
export type SeatAbsenceRow = typeof seatAbsenceTable.$inferSelect;

export interface ConnectionToRemember {
  readonly connectionId: string;
  readonly gameCode: string;
  readonly seatIndex: SeatIndex | null;
  readonly connectedAt: Date;
}

// @FollowsBlueprint repository-query
export async function rememberConnection(connection: ConnectionToRemember): Promise<void> {
  await getDatabase().insert(socketConnectionTable).values(connection).onConflictDoNothing();
}

export async function closeConnection(
  connectionId: string,
  disconnectedAt: Date,
): Promise<SocketConnectionRow | null> {
  const [row] = await getDatabase()
    .update(socketConnectionTable)
    .set({ disconnectedAt })
    .where(
      and(
        eq(socketConnectionTable.connectionId, connectionId),
        isNull(socketConnectionTable.disconnectedAt),
      ),
    )
    .returning();
  return row ?? null;
}

export async function listOpenConnections(gameCode: string): Promise<SocketConnectionRow[]> {
  return await getDatabase()
    .select()
    .from(socketConnectionTable)
    .where(
      and(
        eq(socketConnectionTable.gameCode, gameCode),
        isNull(socketConnectionTable.disconnectedAt),
      ),
    )
    .orderBy(asc(socketConnectionTable.connectedAt));
}

export async function openAbsence(
  gameCode: string,
  seatIndex: SeatIndex,
  since: Date,
): Promise<void> {
  await getDatabase()
    .insert(seatAbsenceTable)
    .values({ gameCode, seatIndex, since })
    .onConflictDoNothing();
}

export async function closeAbsences(
  gameCode: string,
  seatIndex: SeatIndex,
  endedAt: Date,
): Promise<void> {
  await getDatabase()
    .update(seatAbsenceTable)
    .set({ endedAt })
    .where(
      and(
        eq(seatAbsenceTable.gameCode, gameCode),
        eq(seatAbsenceTable.seatIndex, seatIndex),
        isNull(seatAbsenceTable.endedAt),
      ),
    );
}

export async function listOpenAbsences(gameCode: string): Promise<SeatAbsenceRow[]> {
  return await getDatabase()
    .select()
    .from(seatAbsenceTable)
    .where(and(eq(seatAbsenceTable.gameCode, gameCode), isNull(seatAbsenceTable.endedAt)))
    .orderBy(asc(seatAbsenceTable.since));
}

export async function findTableFacts(gameCode: string): Promise<TableFacts | null> {
  const [game] = await getDatabase()
    .select({ status: gameTable.status, hostSeat: gameTable.hostSeat })
    .from(gameTable)
    .where(eq(gameTable.code, gameCode))
    .limit(1);
  if (game === undefined) return null;
  const seats: SeatClaim[] = await getDatabase()
    .select({
      seatIndex: seatTable.seatIndex,
      kind: seatTable.kind,
      claimedAt: seatTable.claimedAt,
    })
    .from(seatTable)
    .where(eq(seatTable.gameCode, gameCode));
  return { status: game.status, hostSeat: game.hostSeat, seats };
}

export async function moveHost(
  gameCode: string,
  leavingHost: SeatIndex,
  heir: SeatIndex,
): Promise<void> {
  await getDatabase()
    .update(gameTable)
    .set({ hostSeat: heir })
    .where(and(eq(gameTable.code, gameCode), eq(gameTable.hostSeat, leavingHost)));
}
