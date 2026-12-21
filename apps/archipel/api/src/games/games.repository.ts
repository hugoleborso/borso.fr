import type { ActionRecord } from '@domain/action.types';
import type { GameSettings, PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { actorSchema, outcomeSchema, recordEntrySchema } from '../play/play.schema';
import type { StoredGame } from './game-answer.core';
import { friendGroupMemberTable } from '../groups/groups.schema';
import {
  gameActionTable,
  gameTable,
  seatDepartureTable,
  seatTable,
  storedSettingsSchema,
} from './games.schema';

export type GameRow = typeof gameTable.$inferSelect;
export type SeatRow = typeof seatTable.$inferSelect;
type RecordRow = typeof gameActionTable.$inferSelect;

export async function runInOneTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

// @FollowsBlueprint repository-json-column
function rowToGame(row: GameRow): StoredGame {
  const settings: unknown = JSON.parse(row.settings);
  return {
    code: row.code,
    status: row.status,
    revision: row.revision,
    snapshot: row.snapshot,
    hostSeat: row.hostSeat,
    settings: storedSettingsSchema.parse(settings),
    rematchCode: row.rematchCode,
    groupId: row.groupId,
  };
}

function rowToRecord(row: RecordRow): ActionRecord {
  const actor: unknown = JSON.parse(row.actor);
  const action: unknown = JSON.parse(row.action);
  const outcome: unknown = row.outcome === null ? null : JSON.parse(row.outcome);
  return {
    revision: row.revision,
    actor: actorSchema.parse(actor),
    action: recordEntrySchema.parse(action),
    outcome: outcome === null ? null : outcomeSchema.parse(outcome),
    at: row.createdAt.toISOString(),
    revisionSeen: row.revisionSeen,
  };
}

export interface GameToCreate {
  readonly code: string;
  readonly settings: GameSettings;
  readonly snapshot: string;
  readonly hostSeat: SeatIndex;
  readonly createdAt: Date;
  readonly groupId: string | null;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function insertGameUnlessCodeTaken(
  executor: DatabaseExecutor,
  game: GameToCreate,
): Promise<StoredGame | null> {
  const [row] = await executor
    .insert(gameTable)
    .values({
      code: game.code,
      settings: JSON.stringify(game.settings),
      mapSeed: game.settings.mapSeed,
      status: 'lobby',
      revision: 0,
      snapshot: game.snapshot,
      hostSeat: game.hostSeat,
      groupId: game.groupId,
      createdAt: game.createdAt,
    })
    .onConflictDoNothing()
    .returning();
  return row === undefined ? null : rowToGame(row);
}

// @FollowsBlueprint repository-query
export async function findGame(
  executor: DatabaseExecutor,
  code: string,
): Promise<StoredGame | null> {
  const [row] = await executor
    .select()
    .from(gameTable)
    .where(and(eq(gameTable.code, code), isNull(gameTable.closedAt)))
    .limit(1);
  return row === undefined ? null : rowToGame(row);
}

export async function findGameGroupId(
  executor: DatabaseExecutor,
  code: string,
): Promise<string | null> {
  const [row] = await executor
    .select({ groupId: gameTable.groupId })
    .from(gameTable)
    .where(eq(gameTable.code, code))
    .limit(1);
  return row?.groupId ?? null;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function joinGroupOfGame(
  executor: DatabaseExecutor,
  code: string,
  playerId: string,
  now: Date,
): Promise<void> {
  const groupId = await findGameGroupId(executor, code);
  if (groupId === null) return;
  await executor
    .insert(friendGroupMemberTable)
    .values({ groupId, playerId, joinedAt: now })
    .onConflictDoNothing();
}

export async function didClaimRematch(
  executor: DatabaseExecutor,
  code: string,
  rematchCode: string,
): Promise<boolean> {
  const claimed = await executor
    .update(gameTable)
    .set({ rematchCode })
    .where(and(eq(gameTable.code, code), isNull(gameTable.rematchCode)))
    .returning({ code: gameTable.code });
  return claimed.length > 0;
}

export async function holdLobbyHost(
  executor: DatabaseExecutor,
  code: string,
): Promise<SeatIndex | null> {
  const [held] = await executor
    .update(gameTable)
    .set({ status: 'lobby' })
    .where(and(eq(gameTable.code, code), eq(gameTable.status, 'lobby')))
    .returning({ hostSeat: gameTable.hostSeat });
  return held?.hostSeat ?? null;
}

export async function updateHostSeat(
  executor: DatabaseExecutor,
  code: string,
  heir: SeatIndex,
): Promise<void> {
  await executor.update(gameTable).set({ hostSeat: heir }).where(eq(gameTable.code, code));
}

export async function closeLobby(
  executor: DatabaseExecutor,
  code: string,
  closedAt: Date,
): Promise<string[]> {
  await executor.update(gameTable).set({ closedAt }).where(eq(gameTable.code, code));
  const reopened = await executor
    .update(gameTable)
    .set({ rematchCode: null })
    .where(eq(gameTable.rematchCode, code))
    .returning({ code: gameTable.code });
  return reopened.map((game) => game.code);
}

export async function didHoldLobby(executor: DatabaseExecutor, code: string): Promise<boolean> {
  const held = await executor
    .update(gameTable)
    .set({ status: 'lobby' })
    .where(and(eq(gameTable.code, code), eq(gameTable.status, 'lobby')))
    .returning({ code: gameTable.code });
  return held.length > 0;
}

export async function updateLobbySettings(
  executor: DatabaseExecutor,
  code: string,
  settings: GameSettings,
  snapshot: string,
): Promise<void> {
  await executor
    .update(gameTable)
    .set({ settings: JSON.stringify(settings), snapshot })
    .where(eq(gameTable.code, code));
}

export async function listSeats(executor: DatabaseExecutor, code: string): Promise<SeatRow[]> {
  return await executor
    .select()
    .from(seatTable)
    .where(eq(seatTable.gameCode, code))
    .orderBy(asc(seatTable.seatIndex));
}

export async function didClaimSeat(
  executor: DatabaseExecutor,
  seat: typeof seatTable.$inferInsert,
): Promise<boolean> {
  const claimed = await executor
    .insert(seatTable)
    .values(seat)
    .onConflictDoNothing()
    .returning({ seatIndex: seatTable.seatIndex });
  return claimed.length > 0;
}

export async function releaseSeat(
  executor: DatabaseExecutor,
  seat: SeatRow,
  leftAt: Date,
): Promise<void> {
  await executor.insert(seatDepartureTable).values({ ...seat, leftAt });
  await executor
    .delete(seatTable)
    .where(and(eq(seatTable.gameCode, seat.gameCode), eq(seatTable.seatIndex, seat.seatIndex)));
}

export async function removeBotSeats(executor: DatabaseExecutor, code: string): Promise<void> {
  await executor
    .delete(seatTable)
    .where(and(eq(seatTable.gameCode, code), eq(seatTable.kind, 'bot')));
}

export async function updateSeatColour(
  executor: DatabaseExecutor,
  code: string,
  seat: SeatIndex,
  colour: PlayerColour,
): Promise<void> {
  await executor
    .update(seatTable)
    .set({ colour })
    .where(and(eq(seatTable.gameCode, code), eq(seatTable.seatIndex, seat)));
}

export async function updateSeatReady(
  executor: DatabaseExecutor,
  code: string,
  seat: SeatIndex,
  readyAt: Date | null,
): Promise<void> {
  await executor
    .update(seatTable)
    .set({ readyAt })
    .where(and(eq(seatTable.gameCode, code), eq(seatTable.seatIndex, seat)));
}

export async function findSeatByTokenHash(
  executor: DatabaseExecutor,
  code: string,
  tokenHash: string,
): Promise<SeatRow | null> {
  const [row] = await executor
    .select()
    .from(seatTable)
    .where(and(eq(seatTable.gameCode, code), eq(seatTable.tokenHash, tokenHash)))
    .limit(1);
  return row ?? null;
}

export async function listRecords(
  executor: DatabaseExecutor,
  code: string,
): Promise<ActionRecord[]> {
  const rows = await executor
    .select()
    .from(gameActionTable)
    .where(eq(gameActionTable.gameCode, code))
    .orderBy(asc(gameActionTable.revision));
  return rows.map(rowToRecord);
}

export interface RevisionClaim {
  readonly code: string;
  readonly from: number;
  readonly record: ActionRecord;
  readonly status: GameStatus;
  readonly snapshot: string;
  readonly finishedAt: Date | null;
}

// @FollowsBlueprint repository-conditional-claim
export async function didAppendRecord(
  executor: DatabaseExecutor,
  claim: RevisionClaim,
): Promise<boolean> {
  const claimed = await executor
    .update(gameTable)
    .set({
      revision: claim.from + 1,
      status: claim.status,
      snapshot: claim.snapshot,
      finishedAt: claim.finishedAt,
    })
    .where(and(eq(gameTable.code, claim.code), eq(gameTable.revision, claim.from)))
    .returning({ code: gameTable.code });
  if (claimed.length === 0) return false;
  const { record } = claim;
  await executor.insert(gameActionTable).values({
    gameCode: claim.code,
    revision: record.revision,
    actor: JSON.stringify(record.actor),
    action: JSON.stringify(record.action),
    outcome: record.outcome === null ? null : JSON.stringify(record.outcome),
    revisionSeen: record.revisionSeen,
    createdAt: new Date(record.at),
  });
  return true;
}
