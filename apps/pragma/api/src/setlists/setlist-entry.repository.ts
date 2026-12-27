import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import { refuseUnseenChange } from '@borso/shared/persistence/database/seen-change';
import {
  lineupOverrideSchema,
  type SetlistEntryPersistedUpdate,
  setlistEntryTable,
} from './setlists.schema';

export type LineupOverride = z.infer<typeof lineupOverrideSchema>;

type SetlistEntryRawRow = typeof setlistEntryTable.$inferSelect;

export type SetlistEntryRow = Omit<SetlistEntryRawRow, 'lineupOverride'> & {
  lineupOverride: LineupOverride | null;
};

export type EntryInsertShape = Omit<SetlistEntryRow, 'id'> & { readonly id?: string | undefined };

// @FollowsBlueprint repository-projection
const ENTRY_PROJECTION = {
  id: setlistEntryTable.id,
  setlistId: setlistEntryTable.setlistId,
  songId: setlistEntryTable.songId,
  position: setlistEntryTable.position,
  lineupOverride: setlistEntryTable.lineupOverride,
  energy: setlistEntryTable.energy,
  keyOverride: setlistEntryTable.keyOverride,
  capo: setlistEntryTable.capo,
  notes: setlistEntryTable.notes,
} as const;

// @FollowsBlueprint repository-json-column
function rowToEntry(row: SetlistEntryRawRow): SetlistEntryRow {
  let lineupOverride: LineupOverride | null = null;
  if (row.lineupOverride !== null) {
    const lineupOverrideRaw: unknown = JSON.parse(row.lineupOverride);
    lineupOverride = lineupOverrideSchema.parse(lineupOverrideRaw);
  }
  return {
    id: row.id,
    setlistId: row.setlistId,
    songId: row.songId,
    position: row.position,
    lineupOverride,
    energy: row.energy,
    keyOverride: row.keyOverride,
    capo: row.capo,
    notes: row.notes,
  };
}

type EntryInsertEncoded = typeof setlistEntryTable.$inferInsert;
type EntryUpdateEncoded = Partial<EntryInsertEncoded>;

function encodeEntryInsert(values: EntryInsertShape): EntryInsertEncoded {
  return {
    id: values.id,
    setlistId: values.setlistId,
    songId: values.songId,
    position: values.position,
    energy: values.energy,
    lineupOverride: values.lineupOverride === null ? null : JSON.stringify(values.lineupOverride),
    keyOverride: values.keyOverride,
    capo: values.capo,
    notes: values.notes,
  };
}

function encodeEntryUpdate(updates: SetlistEntryPersistedUpdate): EntryUpdateEncoded {
  const { lineupOverride, ...columns } = updates;
  if (lineupOverride === undefined) return columns;
  return {
    ...columns,
    lineupOverride: lineupOverride === null ? null : JSON.stringify(lineupOverride),
  };
}

type SetlistEntryOwner = Pick<SetlistEntryRawRow, 'setlistId' | 'songId'>;

export async function listEntryOwners(setlistIds: readonly string[]): Promise<SetlistEntryOwner[]> {
  if (setlistIds.length === 0) return [];
  const database = getDatabase();
  return await database
    .select({ setlistId: setlistEntryTable.setlistId, songId: setlistEntryTable.songId })
    .from(setlistEntryTable)
    .where(inArray(setlistEntryTable.setlistId, [...setlistIds]))
    .orderBy(asc(setlistEntryTable.setlistId), asc(setlistEntryTable.position));
}

export async function listEntries(setlistId: string): Promise<SetlistEntryRow[]> {
  const database = getDatabase();
  const rows = await database
    .select(ENTRY_PROJECTION)
    .from(setlistEntryTable)
    .where(eq(setlistEntryTable.setlistId, setlistId))
    .orderBy(asc(setlistEntryTable.position));
  return rows.map((row) => rowToEntry(row));
}

export async function listEntriesOfSetlists(
  setlistIds: readonly string[],
): Promise<SetlistEntryRow[]> {
  if (setlistIds.length === 0) return [];
  const rows = await getDatabase()
    .select(ENTRY_PROJECTION)
    .from(setlistEntryTable)
    .where(inArray(setlistEntryTable.setlistId, [...setlistIds]))
    .orderBy(asc(setlistEntryTable.position));
  return rows.map((row) => rowToEntry(row));
}

// @FollowsBlueprint repository-query
export async function listAllEntries(): Promise<SetlistEntryRow[]> {
  const rows = await getDatabase()
    .select(ENTRY_PROJECTION)
    .from(setlistEntryTable)
    .orderBy(
      asc(setlistEntryTable.setlistId),
      asc(setlistEntryTable.position),
      asc(setlistEntryTable.id),
    );
  return rows.map((row) => rowToEntry(row));
}

export async function updateEntryWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  entryId: string,
  { seen, ...updates }: SetlistEntryPersistedUpdate,
): Promise<SetlistEntryRow | null> {
  const isEntryOfSetlist = and(
    eq(setlistEntryTable.id, entryId),
    eq(setlistEntryTable.setlistId, setlistId),
  );
  const [stored] = await executor
    .update(setlistEntryTable)
    .set({ notes: sql`${setlistEntryTable.notes}` })
    .where(isEntryOfSetlist)
    .returning(ENTRY_PROJECTION);
  refuseUnseenChange(seen, updates, stored === undefined ? {} : rowToEntry(stored));
  const [row] = await executor
    .update(setlistEntryTable)
    .set(encodeEntryUpdate(updates))
    .where(isEntryOfSetlist)
    .returning(ENTRY_PROJECTION);
  return row === undefined ? null : rowToEntry(row);
}

export async function deleteEntriesWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  entryIds: readonly string[],
): Promise<DeletionOutcome> {
  const deleted = await executor
    .delete(setlistEntryTable)
    .where(
      and(inArray(setlistEntryTable.id, [...entryIds]), eq(setlistEntryTable.setlistId, setlistId)),
    )
    .returning({ id: setlistEntryTable.id });
  return selectDeletionOutcome(deleted.length);
}

export async function removeEntriesSeenWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  seenIds: readonly string[] | undefined,
): Promise<SetlistEntryRow[]> {
  const isSeen = seenIds && inArray(setlistEntryTable.id, [...seenIds]);
  const removed = await executor
    .delete(setlistEntryTable)
    .where(and(eq(setlistEntryTable.setlistId, setlistId), isSeen))
    .returning(ENTRY_PROJECTION);
  return removed.map((row) => rowToEntry(row));
}

export async function setEntryPositionWithin(
  executor: DatabaseExecutor,
  entryId: string,
  position: number,
): Promise<void> {
  await executor
    .update(setlistEntryTable)
    .set({ position })
    .where(eq(setlistEntryTable.id, entryId));
}

export async function listEntryPositionsWithin(
  executor: DatabaseExecutor,
  setlistId: string,
): Promise<Pick<SetlistEntryRawRow, 'id' | 'position'>[]> {
  return await executor
    .select({ id: setlistEntryTable.id, position: setlistEntryTable.position })
    .from(setlistEntryTable)
    .where(eq(setlistEntryTable.setlistId, setlistId));
}

export async function listEntriesByIdsWithin(
  executor: DatabaseExecutor,
  entryIds: readonly string[],
): Promise<SetlistEntryRow[]> {
  if (entryIds.length === 0) return [];
  const rows = await executor
    .select(ENTRY_PROJECTION)
    .from(setlistEntryTable)
    .where(inArray(setlistEntryTable.id, [...entryIds]));
  return rows.map((row) => rowToEntry(row));
}

export async function insertEntryWithin(
  executor: DatabaseExecutor,
  values: EntryInsertShape,
): Promise<SetlistEntryRow> {
  const [row] = await executor
    .insert(setlistEntryTable)
    .values(encodeEntryInsert(values))
    .returning(ENTRY_PROJECTION);
  if (row === undefined) throw new Error('insert returned no row');
  return rowToEntry(row);
}
