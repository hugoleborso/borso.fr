import type { z } from 'zod';
import type { DatabaseExecutor } from '../database/client';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import type { WriteActor } from '../notifications/notifications.service';
import { didClaimSongWithin } from '../songs/songs.service';
import {
  arrangeReturnedSong,
  arrangeSeenReorder,
  type SongPlace,
} from '@domain/setlist-order.core';
import { hasAnyField } from '../helpers/persistence/partial-update.utils';
import { refuseConflictingChange } from '../helpers/persistence/seen-change.core';
import {
  deleteEntryWithin,
  type EntryInsertShape,
  insertEntryWithin,
  listEntriesByIdsWithin,
  type SetlistEntryRow,
  updateEntry,
} from './setlist-entry.repository';
import {
  compactItemsWithin,
  listItemsWithin,
  nextItemPositionWithin,
  writeItemOrderWithin,
} from './setlist-position.service';
import { didClaimSetlistWithin, runInOneSetlistTransaction } from './setlists.repository';
import type {
  SetlistEntryPersistedUpdate,
  setlistEntryBatchCreateSchema,
  setlistEntryCreateSchema,
} from './setlists.schema';
import { notifySetlistChangedById } from './setlists.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

type EntryCreateInput = z.infer<typeof setlistEntryCreateSchema>;
type EntryBatchCreateInput = z.infer<typeof setlistEntryBatchCreateSchema>;

type NewEntry = Omit<EntryInsertShape, 'setlistId' | 'position'>;

interface AppendedEntries {
  readonly entries: SetlistEntryRow[];
  readonly hasNewEntry: boolean;
}

async function appendEntriesOnceWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  newEntries: readonly NewEntry[],
): Promise<AppendedEntries | null> {
  const givenIds = newEntries.flatMap((entry) => entry.id ?? []);
  const known = await listEntriesByIdsWithin(executor, givenIds);
  if (known.some((entry) => entry.setlistId !== setlistId)) return null;
  const knownById = new Map(known.map((entry) => [entry.id, entry]));
  const writtenEntries: SetlistEntryRow[] = [];
  let position = await nextItemPositionWithin(executor, setlistId);
  for (const newEntry of newEntries) {
    const knownEntry = knownById.get(newEntry.id ?? '');
    if (knownEntry === undefined) {
      writtenEntries.push(await insertEntryWithin(executor, { ...newEntry, setlistId, position }));
      position += 1;
    } else {
      writtenEntries.push(knownEntry);
    }
  }
  return { entries: writtenEntries, hasNewEntry: known.length < newEntries.length };
}

async function placeEntryWithin(
  executor: DatabaseExecutor,
  entry: SetlistEntryRow,
  place: SongPlace,
): Promise<SetlistEntryRow> {
  const runningOrder = await listItemsWithin(executor, entry.setlistId);
  const orderedIds = arrangeReturnedSong(runningOrder, entry.id, place);
  await writeItemOrderWithin(executor, runningOrder, orderedIds);
  return { ...entry, position: orderedIds.indexOf(entry.id) };
}

export type AppendEntryOutcome =
  | { kind: 'ok'; entry: SetlistEntryRow }
  | { kind: 'not-found' }
  | { kind: 'id-taken' };

export async function appendEntry(
  setlistId: string,
  input: EntryCreateInput,
  actor: WriteActor,
): Promise<AppendEntryOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'song.id': input.songId });
  const { index, precedingIds, ...newEntry } = input;
  const { outcome, hasNewEntry } = await runInOneSetlistTransaction(
    async (executor): Promise<{ outcome: AppendEntryOutcome; hasNewEntry: boolean }> => {
      const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
      if (!isSetlistClaimed) return { outcome: { kind: 'not-found' }, hasNewEntry: false };
      const appended = await appendEntriesOnceWithin(executor, setlistId, [newEntry]);
      const entry = appended?.entries[0];
      if (appended === null || entry === undefined) {
        return { outcome: { kind: 'id-taken' }, hasNewEntry: false };
      }
      const place = precedingIds ?? index;
      const isPlacedAtTheEnd = place === undefined || !appended.hasNewEntry;
      const placed = isPlacedAtTheEnd ? entry : await placeEntryWithin(executor, entry, place);
      return { outcome: { kind: 'ok', entry: placed }, hasNewEntry: appended.hasNewEntry };
    },
  );
  if (hasNewEntry) await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

export type AddEntriesOutcome =
  | { kind: 'ok'; entries: SetlistEntryRow[] }
  | { kind: 'not-found' }
  | { kind: 'song-not-found' }
  | { kind: 'id-taken' };

async function didClaimEverySongWithin(
  executor: DatabaseExecutor,
  songIds: readonly string[],
): Promise<boolean> {
  for (const songId of songIds) {
    if (!(await didClaimSongWithin(executor, songId))) return false;
  }
  return true;
}

const PLAIN_ENTRY = {
  energy: null,
  lineupOverride: null,
  keyOverride: null,
  capo: null,
  notes: '',
} as const;

// @FollowsBlueprint service-crud-update
export async function addEntries(
  setlistId: string,
  input: EntryBatchCreateInput,
  actor: WriteActor,
): Promise<AddEntriesOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.songs_added': input.songIds.length });
  const { outcome, hasNewEntry } = await runInOneSetlistTransaction(
    async (executor): Promise<{ outcome: AddEntriesOutcome; hasNewEntry: boolean }> => {
      const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
      if (!isSetlistClaimed) return { outcome: { kind: 'not-found' }, hasNewEntry: false };
      const isEverySongClaimed = await didClaimEverySongWithin(executor, input.songIds);
      if (!isEverySongClaimed) return { outcome: { kind: 'song-not-found' }, hasNewEntry: false };
      const appended = await appendEntriesOnceWithin(
        executor,
        setlistId,
        input.songIds.map((songId, offset) => ({
          ...PLAIN_ENTRY,
          id: input.entryIds?.[offset],
          songId,
        })),
      );
      if (appended === null) return { outcome: { kind: 'id-taken' }, hasNewEntry: false };
      const { entries } = appended;
      return { outcome: { kind: 'ok', entries }, hasNewEntry: appended.hasNewEntry };
    },
  );
  if (hasNewEntry) await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

// @FollowsBlueprint service-crud-update
export async function patchEntry(
  setlistId: string,
  entryId: string,
  input: SetlistEntryPersistedUpdate,
  actor: WriteActor,
): Promise<{ kind: 'ok'; entry: SetlistEntryRow } | { kind: 'empty' } | { kind: 'not-found' }> {
  addWideEventFields({
    'setlist.id': setlistId,
    'setlist_entry.id': entryId,
    'setlist_entry.changed': Object.keys(input).filter((field) => field !== 'seen'),
  });
  if (!hasAnyField(input)) return { kind: 'empty' };
  const entry = await updateEntry(setlistId, entryId, input);
  if (entry === null) return { kind: 'not-found' };
  await notifySetlistChangedById(setlistId, actor);
  return { kind: 'ok', entry };
}

export async function removeEntryAndCompact(
  setlistId: string,
  entryId: string,
  actor: WriteActor,
): Promise<DeletionOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist_entry.id': entryId });
  const outcome = await runInOneSetlistTransaction(async (executor): Promise<DeletionOutcome> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return 'not-found';
    const deletion = await deleteEntryWithin(executor, setlistId, entryId);
    await compactItemsWithin(executor, setlistId);
    return deletion;
  });
  if (outcome === 'not-found') return outcome;
  await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

export type ReorderResult = { kind: 'ok'; orderedIds: string[] } | { kind: 'not-found' };

export interface RequestedOrder {
  readonly entryIds: readonly string[];
  readonly entryIdsSeen?: readonly string[] | undefined;
}

export async function reorderEntries(
  setlistId: string,
  order: RequestedOrder,
  actor: WriteActor,
): Promise<ReorderResult> {
  const { entryIds } = order;
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.reordered': entryIds.length });
  const reorder = await runInOneSetlistTransaction(async (executor): Promise<ReorderResult> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return { kind: 'not-found' };
    const runningOrder = await listItemsWithin(executor, setlistId);
    const { orderedIds, conflictingParts } = arrangeSeenReorder(
      runningOrder,
      entryIds,
      order.entryIdsSeen,
    );
    refuseConflictingChange(conflictingParts);
    await writeItemOrderWithin(executor, runningOrder, orderedIds);
    return { kind: 'ok', orderedIds };
  });
  if (reorder.kind !== 'ok') return reorder;
  await notifySetlistChangedById(setlistId, actor);
  return reorder;
}
