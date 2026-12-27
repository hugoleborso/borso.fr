/** @Feature setlists */

import {
  arrangeReorder,
  arrangeReturnedSong,
  selectNextItemPosition,
} from '@domain/setlist-order.core';
import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import type { api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import type { BandChange } from '../band/change-waiter.utils';
import { type ReadOutcome, selectReadOutcome } from '../read-outcome.utils';
import { readEntryAppends } from './entry-appends.store';
import { listSetlistItems, placeSetlistItems } from './setlist-items.queries';
import {
  buildPlainEntry,
  buildRestoredEntry,
  groupEntriesBySetlist,
  type MinimalSetlistEntry,
  toEntryPatch,
} from './setlists.utils';

// @FollowsBlueprint query-band-read
export function useSetlistEntries(setlistId: string) {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query
      .from({ entry: collections.setlistEntries })
      .where(({ entry }) => eq(entry.setlistId, setlistId))
      .orderBy(({ entry }) => entry.position)
      .orderBy(({ entry }) => entry.id),
  );
  return useBandRead(
    ['setlistEntries'],
    useMemo(() => ({ entries: rows }), [rows]),
    setlistId,
  );
}

export interface EntriesOfSetlists {
  readonly entriesBySetlistId: Readonly<Record<string, readonly BandRow<'setlistEntries'>[]>>;
  readonly outcome: ReadOutcome;
}

// @FollowsBlueprint query-band-read
export function useEntriesOfSetlists(setlistIds: readonly string[]): EntriesOfSetlists {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query
      .from({ entry: collections.setlistEntries })
      .orderBy(({ entry }) => entry.position)
      .orderBy(({ entry }) => entry.id),
  );
  const read = useBandRead(['setlistEntries'], rows, setlistIds);
  const entriesBySetlistId = useMemo(() => groupEntriesBySetlist(rows), [rows]);
  return { entriesBySetlistId, outcome: selectReadOutcome([read]) };
}

export interface AddSetlistEntriesVariables {
  readonly id: string;
  readonly setlistId: string;
  readonly songIds: readonly string[];
}

// @FollowsBlueprint query-band-change
export function addSetlistEntries(variables: AddSetlistEntriesVariables): BandChange {
  const { setlistEntries } = readBand().collections;
  const { id: batchId, setlistId, songIds } = variables;
  return changeBand('addSetlistEntries', () => {
    const firstPosition = selectNextItemPosition(listSetlistItems(setlistId));
    for (const [offset, { songId, temporaryId }] of readEntryAppends(batchId, songIds).entries()) {
      const position = firstPosition + offset;
      setlistEntries.insert(buildPlainEntry({ id: temporaryId, setlistId, songId, position }));
    }
  });
}

export function useAddSetlistEntries() {
  return useBandChange(addSetlistEntries);
}

export type SetlistEntryPatch = { readonly seen: SeenByAuthor } & Omit<
  Parameters<(typeof api.api.setlists)[':id']['entries'][':entryId']['$put']>[0]['json'],
  'seen'
>;

interface NamedEntry {
  readonly setlistId: string;
  readonly entryId: string;
}

// @FollowsBlueprint query-band-change
export function useUpdateSetlistEntry() {
  const { setlistEntries } = readBand().collections;
  return useBandChange(
    ({ setlistId: _setlistId, entryId, seen, ...fields }: NamedEntry & SetlistEntryPatch) => {
      const patch = toEntryPatch(fields);
      return changeBandRow('updateSetlistEntry', 'setlistEntries', entryId, {
        patch,
        draw: () => {
          setlistEntries.update(entryId, (entry) => {
            Object.assign(entry, patch);
          });
        },
        seen,
      });
    },
  );
}

// @FollowsBlueprint query-band-change
export function removeSetlistEntry({ entryId }: NamedEntry): BandChange {
  const { setlistEntries } = readBand().collections;
  return changeBand('deleteSetlistEntry', () => {
    const isListed = setlistEntries.has(entryId);
    if (isListed) setlistEntries.delete(entryId);
  });
}

export function useDeleteSetlistEntry() {
  return useBandChange(removeSetlistEntry);
}

export interface RestoreSetlistEntryVariables {
  readonly setlistId: string;
  readonly entry: MinimalSetlistEntry;
  readonly precedingIds: readonly string[];
}

// @FollowsBlueprint query-band-change
export function useRestoreSetlistEntry() {
  const { setlistEntries } = readBand().collections;
  return useBandChange(({ setlistId, entry, precedingIds }: RestoreSetlistEntryVariables) =>
    changeBand(
      'restoreSetlistEntry',
      () => {
        const { id, songId, energy, keyOverride, capo, notes, lineupOverride } = entry;
        const position = selectNextItemPosition(listSetlistItems(setlistId));
        const restored = { energy, keyOverride, capo, notes, lineupOverride };
        setlistEntries.insert({ id, setlistId, songId, position, ...restored });
        placeSetlistItems(arrangeReturnedSong(listSetlistItems(setlistId), id, precedingIds));
      },
      buildRestoredEntry(entry, precedingIds),
    ),
  );
}

interface NewOrder {
  readonly setlistId: string;
  readonly entryIds: readonly string[];
}

// @FollowsBlueprint query-band-change
export function useReorderSetlist() {
  return useBandChange((order: NewOrder) =>
    changeBand(
      'reorderSetlist',
      () => placeSetlistItems(arrangeReorder(listSetlistItems(order.setlistId), order.entryIds)),
      {
        ...order,
        seen: { entryIdsSeen: listSetlistItems(order.setlistId).map((item) => item.id) },
      },
      { collection: 'setlists', key: order.setlistId },
    ),
  );
}
