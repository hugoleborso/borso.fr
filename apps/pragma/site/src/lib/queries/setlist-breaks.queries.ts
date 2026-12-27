/** @Feature setlists */

import { countSongsBefore, placeBreakAfter } from '@domain/setlist-order.core';
import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import { listSetlistItems, placeSetlistItems } from './setlist-items.queries';

// @FollowsBlueprint query-band-read
export function useSetlistBreaks(setlistId: string) {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query
      .from({ row: collections.setlistBreaks })
      .where(({ row }) => eq(row.setlistId, setlistId))
      .orderBy(({ row }) => row.position)
      .orderBy(({ row }) => row.id),
  );
  const { data: entries } = useLiveQuery((query) =>
    query
      .from({ entry: collections.setlistEntries })
      .where(({ entry }) => eq(entry.setlistId, setlistId)),
  );
  return useBandRead(
    ['setlistBreaks', 'setlistEntries'],
    useMemo(() => ({ breaks: countSongsBefore(entries, rows) }), [entries, rows]),
    setlistId,
  );
}

interface BreakInsertion {
  readonly id: string;
  readonly setlistId: string;
  readonly afterEntryId: string;
}

// @FollowsBlueprint query-band-change
export function useInsertSetlistBreak() {
  const { setlistBreaks } = readBand().collections;
  return useBandChange(({ id, setlistId, afterEntryId }: BreakInsertion) =>
    changeBand(
      'insertSetlistBreak',
      () => {
        const itemIds = listSetlistItems(setlistId).map((item) => item.id);
        const orderedIds = placeBreakAfter(itemIds, afterEntryId, id) ?? [...itemIds, id];
        const position = orderedIds.indexOf(id);
        setlistBreaks.insert({ id, setlistId, label: '', position, songsBefore: position });
        placeSetlistItems(orderedIds);
      },
      { afterEntryId },
    ),
  );
}

interface NamedBreak {
  readonly setlistId: string;
  readonly breakId: string;
}

interface BreakRename extends NamedBreak {
  readonly label: string;
  readonly labelSeen: string;
}

// @FollowsBlueprint query-band-change
export function useRenameSetlistBreak() {
  const { setlistBreaks } = readBand().collections;
  return useBandChange(({ breakId, label, labelSeen }: BreakRename) =>
    changeBandRow('renameSetlistBreak', 'setlistBreaks', breakId, {
      patch: { label },
      seen: { label: labelSeen },
      draw: () => {
        setlistBreaks.update(breakId, (row) => {
          Object.assign(row, { label });
        });
      },
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteSetlistBreak() {
  const { setlistBreaks } = readBand().collections;
  return useBandChange(({ breakId }: NamedBreak) =>
    changeBand('deleteSetlistBreak', () => {
      const isListed = setlistBreaks.has(breakId);
      if (isListed) setlistBreaks.delete(breakId);
    }),
  );
}
