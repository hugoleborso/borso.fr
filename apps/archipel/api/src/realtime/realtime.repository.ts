import type { SeatIndex } from '@domain/game-settings.types';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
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

export async function runRealtimeTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export function lendRealtimeDatabase(): DatabaseExecutor {
  return getDatabase();
}

// @FollowsBlueprint repository-query
export async function didRememberConnection(
  executor: DatabaseExecutor,
  connection: ConnectionToRemember,
): Promise<boolean> {
  const remembered = await executor
    .insert(socketConnectionTable)
    .values(connection)
    .onConflictDoNothing()
    .returning({ connectionId: socketConnectionTable.connectionId });
  return remembered.length > 0;
}

export async function lockGame(executor: DatabaseExecutor, gameCode: string): Promise<void> {
  await executor
    .select({ code: gameTable.code })
    .from(gameTable)
    .where(eq(gameTable.code, gameCode))
    .for('update');
}

export async function lockSeat(
  executor: DatabaseExecutor,
  gameCode: string,
  seatIndex: SeatIndex,
): Promise<void> {
  await executor
    .select({ seatIndex: seatTable.seatIndex })
    .from(seatTable)
    .where(and(eq(seatTable.gameCode, gameCode), eq(seatTable.seatIndex, seatIndex)))
    .for('update');
}

export async function closeConnection(
  executor: DatabaseExecutor,
  connectionId: string,
  disconnectedAt: Date,
): Promise<SocketConnectionRow | null> {
  const [row] = await executor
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

export async function listOpenConnections(
  executor: DatabaseExecutor,
  gameCode: string,
): Promise<SocketConnectionRow[]> {
  return await executor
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
  executor: DatabaseExecutor,
  gameCode: string,
  seatIndex: SeatIndex,
  since: Date,
): Promise<void> {
  await executor
    .insert(seatAbsenceTable)
    .values({ gameCode, seatIndex, since })
    .onConflictDoNothing();
}

export async function closeAbsences(
  executor: DatabaseExecutor,
  gameCode: string,
  seatIndex: SeatIndex,
  endedAt: Date,
): Promise<void> {
  await executor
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

export async function findTableFacts(
  executor: DatabaseExecutor,
  gameCode: string,
): Promise<TableFacts | null> {
  const [game] = await executor
    .select({ status: gameTable.status, hostSeat: gameTable.hostSeat })
    .from(gameTable)
    .where(eq(gameTable.code, gameCode))
    .limit(1);
  if (game === undefined) return null;
  const seats: SeatClaim[] = await executor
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
  executor: DatabaseExecutor,
  gameCode: string,
  leavingHost: SeatIndex,
  heir: SeatIndex,
): Promise<void> {
  await executor
    .update(gameTable)
    .set({ hostSeat: heir })
    .where(and(eq(gameTable.code, gameCode), eq(gameTable.hostSeat, leavingHost)));
}
