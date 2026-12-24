import type { z } from 'zod';
import type { DatabaseExecutor } from '../database/client';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import type { WriteActor } from '../notifications/notifications.service';
import { didClaimSongWithin } from '../songs/songs.service';
import { arrangeReorder } from './setlist-break.core';
import {
  deleteEntryWithin,
  insertEntryWithin,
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

export type AppendEntryOutcome = { kind: 'ok'; entry: SetlistEntryRow } | { kind: 'not-found' };

export async function appendEntry(
  setlistId: string,
  input: EntryCreateInput,
  actor: WriteActor,
): Promise<AppendEntryOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'song.id': input.songId });
  const entry = await runInOneSetlistTransaction(async (executor) => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return null;
    return await insertEntryWithin(executor, {
      setlistId,
      songId: input.songId,
      position: await nextItemPositionWithin(executor, setlistId),
      energy: input.energy,
      lineupOverride: input.lineupOverride,
      keyOverride: input.keyOverride,
      capo: input.capo,
      notes: input.notes,
    });
  });
  if (entry === null) return { kind: 'not-found' };
  await notifySetlistChangedById(setlistId, actor);
  return { kind: 'ok', entry };
}

export type AddEntriesOutcome =
  | { kind: 'ok'; entries: SetlistEntryRow[] }
  | { kind: 'not-found' }
  | { kind: 'song-not-found' };

async function didClaimEverySongWithin(
  executor: DatabaseExecutor,
  songIds: readonly string[],
): Promise<boolean> {
  for (const songId of songIds) {
    if (!(await didClaimSongWithin(executor, songId))) return false;
  }
  return true;
}

async function appendSongsWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  songIds: readonly string[],
): Promise<SetlistEntryRow[]> {
  const firstPosition = await nextItemPositionWithin(executor, setlistId);
  const appended: SetlistEntryRow[] = [];
  for (const [offset, songId] of songIds.entries()) {
    appended.push(
      await insertEntryWithin(executor, {
        setlistId,
        songId,
        position: firstPosition + offset,
        energy: null,
        lineupOverride: null,
        keyOverride: null,
        capo: null,
        notes: '',
      }),
    );
  }
  return appended;
}

// @FollowsBlueprint service-crud-update
export async function addEntries(
  setlistId: string,
  input: EntryBatchCreateInput,
  actor: WriteActor,
): Promise<AddEntriesOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.songs_added': input.songIds.length });
  const outcome = await runInOneSetlistTransaction(async (executor): Promise<AddEntriesOutcome> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return { kind: 'not-found' };
    const isEverySongClaimed = await didClaimEverySongWithin(executor, input.songIds);
    if (!isEverySongClaimed) return { kind: 'song-not-found' };
    return { kind: 'ok', entries: await appendSongsWithin(executor, setlistId, input.songIds) };
  });
  if (outcome.kind !== 'ok') return outcome;
  await notifySetlistChangedById(setlistId, actor);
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
    'setlist_entry.changed': Object.keys(input),
  });
  if (Object.keys(input).length === 0) return { kind: 'empty' };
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

export type ReorderResult = { kind: 'ok' } | { kind: 'stale' } | { kind: 'not-found' };

export async function reorderEntries(
  setlistId: string,
  entryIds: readonly string[],
  actor: WriteActor,
): Promise<ReorderResult> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.reordered': entryIds.length });
  const reorder = await runInOneSetlistTransaction(async (executor): Promise<ReorderResult> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return { kind: 'not-found' };
    const runningOrder = await listItemsWithin(executor, setlistId);
    const orderedIds = arrangeReorder(runningOrder, entryIds);
    if (orderedIds === null) return { kind: 'stale' };
    await writeItemOrderWithin(executor, runningOrder, orderedIds);
    return { kind: 'ok' };
  });
  if (reorder.kind !== 'ok') return reorder;
  await notifySetlistChangedById(setlistId, actor);
  return reorder;
}
