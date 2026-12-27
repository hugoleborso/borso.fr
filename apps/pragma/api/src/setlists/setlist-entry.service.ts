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
import {
  listWrittenFields,
  refuseConflictingChange,
} from '../helpers/persistence/seen-change.core';
import { hasInsertion, planAppend } from './setlist-entry.core';
import {
  deleteEntriesWithin,
  type EntryInsertShape,
  insertEntryWithin,
  listEntriesByIdsWithin,
  type SetlistEntryRow,
  updateEntryWithin,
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
  setlistReorderSchema,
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

type AppendOutcome =
  | ({ readonly kind: 'ok' } & AppendedEntries)
  | { readonly kind: 'not-found' | 'song-not-found' | 'id-taken' };

export async function didClaimEverySongWithin(
  executor: DatabaseExecutor,
  songIds: readonly string[],
): Promise<boolean> {
  for (const songId of songIds) {
    if (!(await didClaimSongWithin(executor, songId))) return false;
  }
  return true;
}

async function appendEntriesOnceWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  newEntries: readonly NewEntry[],
): Promise<AppendOutcome> {
  if (!(await didClaimSetlistWithin(executor, setlistId))) return { kind: 'not-found' };
  const songIds = newEntries.map((entry) => entry.songId);
  if (!(await didClaimEverySongWithin(executor, songIds))) return { kind: 'song-not-found' };
  const givenIds = newEntries.flatMap((entry) => entry.id ?? []);
  const known = await listEntriesByIdsWithin(executor, givenIds);
  const firstPosition = await nextItemPositionWithin(executor, setlistId);
  const plan = planAppend(setlistId, newEntries, known, firstPosition);
  if (plan === null) return { kind: 'id-taken' };
  const writtenEntries: SetlistEntryRow[] = [];
  for (const planned of plan) {
    const entry =
      planned.known ??
      (await insertEntryWithin(executor, {
        ...planned.inserted,
        setlistId,
        position: planned.position,
      }));
    writtenEntries.push(entry);
  }
  return { kind: 'ok', entries: writtenEntries, hasNewEntry: hasInsertion(plan) };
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
  | { kind: 'ok'; entry: SetlistEntryRow; hasNewEntry: boolean }
  | { kind: 'not-found' | 'song-not-found' | 'id-taken' };

export async function appendEntry(
  setlistId: string,
  input: EntryCreateInput,
  actor: WriteActor,
): Promise<AppendEntryOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'song.id': input.songId });
  const { index, precedingIds, ...newEntry } = input;
  const outcome = await runInOneSetlistTransaction(
    async (executor): Promise<AppendEntryOutcome> => {
      const appended = await appendEntriesOnceWithin(executor, setlistId, [newEntry]);
      if (appended.kind !== 'ok') return appended;
      const { entries, hasNewEntry } = appended;
      const [entry] = entries;
      if (entry === undefined) throw new Error('the append answered no entry');
      const place = precedingIds ?? index;
      const isPlacedAtTheEnd = place === undefined || !hasNewEntry;
      const placed = isPlacedAtTheEnd ? entry : await placeEntryWithin(executor, entry, place);
      return { kind: 'ok', entry: placed, hasNewEntry };
    },
  );
  if (outcome.kind !== 'ok') return outcome;
  if (outcome.hasNewEntry) await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

const PLAIN_ENTRY = {
  energy: null,
  lineupOverride: null,
  keyOverride: null,
  capo: null,
  notes: '',
} as const;

export async function addEntriesWithoutNotice(
  setlistId: string,
  input: EntryBatchCreateInput,
): Promise<AppendOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.songs_added': input.songIds.length });
  const newEntries = input.songIds.map((songId, offset) => ({
    ...PLAIN_ENTRY,
    id: input.entryIds?.[offset],
    songId,
  }));
  return await runInOneSetlistTransaction(
    async (executor) => await appendEntriesOnceWithin(executor, setlistId, newEntries),
  );
}

// @FollowsBlueprint service-crud-update
export async function addEntries(
  setlistId: string,
  input: EntryBatchCreateInput,
  actor: WriteActor,
): Promise<AppendOutcome> {
  const outcome = await addEntriesWithoutNotice(setlistId, input);
  if (outcome.kind !== 'ok') return outcome;
  if (outcome.hasNewEntry) await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

export type PatchEntryOutcome =
  | { kind: 'ok'; entry: SetlistEntryRow }
  | { kind: 'empty' | 'not-found' | 'song-not-found' };

// @FollowsBlueprint service-crud-update
export async function patchEntry(
  setlistId: string,
  entryId: string,
  input: SetlistEntryPersistedUpdate,
  actor: WriteActor,
): Promise<PatchEntryOutcome> {
  addWideEventFields({
    'setlist.id': setlistId,
    'setlist_entry.id': entryId,
    'setlist_entry.changed': listWrittenFields(input),
  });
  if (!hasAnyField(input)) return { kind: 'empty' };
  const songIds = input.songId === undefined ? [] : [input.songId];
  const outcome = await runInOneSetlistTransaction(async (executor): Promise<PatchEntryOutcome> => {
    if (!(await didClaimEverySongWithin(executor, songIds))) return { kind: 'song-not-found' };
    const entry = await updateEntryWithin(executor, setlistId, entryId, input);
    return entry === null ? { kind: 'not-found' } : { kind: 'ok', entry };
  });
  if (outcome.kind !== 'ok') return outcome;
  await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

export async function removeEntriesAndCompact(
  setlistId: string,
  entryIds: readonly string[],
  actor: WriteActor,
): Promise<DeletionOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist_entry.removed_ids': entryIds });
  const outcome = await runInOneSetlistTransaction(async (executor): Promise<DeletionOutcome> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return 'not-found';
    const deletion = await deleteEntriesWithin(executor, setlistId, entryIds);
    await compactItemsWithin(executor, setlistId);
    return deletion;
  });
  if (outcome === 'not-found') return outcome;
  await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

export type ReorderResult = { kind: 'ok'; orderedIds: string[] } | { kind: 'not-found' };

export type RequestedOrder = Readonly<z.infer<typeof setlistReorderSchema>>;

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
