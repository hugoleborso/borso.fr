import { and, desc, eq, sql } from 'drizzle-orm';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { concertRegistrationTable } from '../concert-registrations/concert-registrations.schema';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { selectWrittenRow, type WrittenRow } from '../helpers/persistence/written-row.utils';
import { deleteGearOfSessionBeingDeleted } from '../gear-items/gear-items-cascade.service';
import { sessionSetlistTable } from '../setlists/setlists.schema';
import { detachTakesOfDeletedSession } from '../takes/takes.service';
import { detachTasksOfSessionBeingDeleted } from '../tasks/tasks.service';
import { encodeSessionInsert, type SessionInsertShape } from './sessions.core';
import { friendsCountSchema, type SessionPersistedUpdate, sessionTable } from './sessions.schema';

type SessionRawRow = Omit<
  typeof sessionTable.$inferSelect,
  'origin' | 'posterS3Key' | 'publicMessage' | 'prizeLabel' | 'prizeIcon'
>;

export type SessionRow = Omit<SessionRawRow, 'friendsCountPerMember'> & {
  friendsCountPerMember: unknown;
};

// @FollowsBlueprint repository-projection
const PROJECTION = {
  id: sessionTable.id,
  kind: sessionTable.kind,
  date: sessionTable.date,
  preparedConcertId: sessionTable.preparedConcertId,
  venue: sessionTable.venue,
  capacity: sessionTable.capacity,
  friendsCountPerMember: sessionTable.friendsCountPerMember,
} as const;

// @FollowsBlueprint repository-json-column
function rowToSession(row: SessionRawRow): SessionRow {
  let friendsCountPerMember: unknown = null;
  if (row.friendsCountPerMember !== null) {
    const friendsCountRaw: unknown = JSON.parse(row.friendsCountPerMember);
    friendsCountPerMember = friendsCountSchema.parse(friendsCountRaw);
  }
  return {
    id: row.id,
    kind: row.kind,
    date: row.date,
    preparedConcertId: row.preparedConcertId,
    venue: row.venue,
    capacity: row.capacity,
    friendsCountPerMember,
  };
}

type SessionUpdateEncoded = Partial<typeof sessionTable.$inferInsert>;

function encodeUpdate(updates: SessionPersistedUpdate): SessionUpdateEncoded {
  const { friendsCountPerMember, ...columns } = updates;
  if (friendsCountPerMember === undefined) return columns;
  return { ...columns, friendsCountPerMember: JSON.stringify(friendsCountPerMember) };
}

// @FollowsBlueprint repository-owned-transaction
export async function runInOneSessionTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function listSessions(): Promise<SessionRow[]> {
  const database = getDatabase();
  const rows = await database
    .select(PROJECTION)
    .from(sessionTable)
    .orderBy(desc(sessionTable.date));
  return rows.map((row) => rowToSession(row));
}

export async function findSessionById(id: string): Promise<SessionRow | null> {
  const database = getDatabase();
  const rows = await database
    .select(PROJECTION)
    .from(sessionTable)
    .where(eq(sessionTable.id, id))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToSession(row);
}

async function findSessionWithin(
  executor: DatabaseExecutor,
  id: string,
): Promise<SessionRow | null> {
  const rows = await executor
    .select(PROJECTION)
    .from(sessionTable)
    .where(eq(sessionTable.id, id))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToSession(row);
}

// @FollowsBlueprint repository-idempotent-upsert
export async function insertSessionWithin(
  executor: DatabaseExecutor,
  values: SessionInsertShape,
  id: string | undefined,
): Promise<WrittenRow<SessionRow>> {
  const [row] = await executor
    .insert(sessionTable)
    .values({ id, ...encodeSessionInsert(values) })
    .onConflictDoNothing({ target: sessionTable.id })
    .returning(PROJECTION);
  return await selectWrittenRow(
    row === undefined ? undefined : rowToSession(row),
    async () => await findSessionWithin(executor, id ?? ''),
  );
}

export async function updateSessionWithin(
  executor: DatabaseExecutor,
  id: string,
  updates: SessionPersistedUpdate,
  seen?: SeenValues,
): Promise<SessionRow | null> {
  const [stored] = await executor
    .update(sessionTable)
    .set({ kind: sql`${sessionTable.kind}` })
    .where(eq(sessionTable.id, id))
    .returning(PROJECTION);
  refuseUnseenChange(seen, updates, stored === undefined ? {} : rowToSession(stored));
  const [row] = await executor
    .update(sessionTable)
    .set(encodeUpdate(updates))
    .where(eq(sessionTable.id, id))
    .returning(PROJECTION);
  return row === undefined ? null : rowToSession(row);
}

export async function didClaimSessionWithin(
  executor: DatabaseExecutor,
  sessionId: string,
): Promise<boolean> {
  const claimed = await executor
    .update(sessionTable)
    .set({ kind: sql`${sessionTable.kind}` })
    .where(eq(sessionTable.id, sessionId))
    .returning({ id: sessionTable.id });
  return claimed.length > 0;
}

export async function didClaimConcertWithin(
  executor: DatabaseExecutor,
  sessionId: string,
): Promise<boolean> {
  const claimed = await executor
    .update(sessionTable)
    .set({ kind: sql`${sessionTable.kind}` })
    .where(and(eq(sessionTable.id, sessionId), eq(sessionTable.kind, CONCERT_KIND)))
    .returning({ id: sessionTable.id });
  return claimed.length > 0;
}

export async function deleteSessionWithCascade(id: string): Promise<DeletionOutcome> {
  return await runInOneSessionTransaction(async (transaction) => {
    const deleted = await transaction
      .delete(sessionTable)
      .where(eq(sessionTable.id, id))
      .returning({ id: sessionTable.id });
    await transaction
      .update(sessionTable)
      .set({ preparedConcertId: null })
      .where(eq(sessionTable.preparedConcertId, id));
    await transaction.delete(sessionSetlistTable).where(eq(sessionSetlistTable.sessionId, id));
    await detachTakesOfDeletedSession(transaction, id);
    await detachTasksOfSessionBeingDeleted(transaction, id);
    await transaction
      .delete(concertRegistrationTable)
      .where(eq(concertRegistrationTable.sessionId, id));
    await deleteGearOfSessionBeingDeleted(transaction, id);
    return selectDeletionOutcome(deleted.length);
  });
}
