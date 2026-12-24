/** @Feature setlists */

import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { refetchOnceWritesSettle } from '../../lib/queries/cache-write.queries';
import {
  useDeleteSetlistEntry,
  useRestoreSetlistEntry,
} from '../../lib/queries/setlist-entries.queries';
import { setlistKeys } from '../../lib/queries/setlists.queries';
import type { MinimalSetlistEntry } from '../../lib/queries/setlists.utils';
import { useTimedOffer } from '../molecules/timed-offer.hook';
import {
  listIdsBefore,
  listItemIds,
  type PlacedBreak,
  recordStoredId,
  type RemovedItem,
} from './setlist-breaks.core';

const UNDO_WINDOW_MS = 6_000;

export type SetlistRemovalFailureKey =
  | 'setlist.failure.remove'
  | 'setlist.failure.restore'
  | 'setlist.failure.reorder';

interface RemovedEntry {
  readonly entry: MinimalSetlistEntry;
  readonly precedingIds: string[];
  readonly wasRemoved: Promise<boolean>;
}

// @FollowsBlueprint hook-stateful-helper
export function useSetlistRemoval(
  setlistId: string,
  entries: readonly MinimalSetlistEntry[],
  breaks: readonly PlacedBreak[],
  onFailure: (key: SetlistRemovalFailureKey) => void,
) {
  const queryClient = useQueryClient();
  const removeEntry = useDeleteSetlistEntry();
  const restoreEntry = useRestoreSetlistEntry();
  const removedEarlier = useRef<RemovedItem[]>([]);
  const offer = useTimedOffer<RemovedEntry>(UNDO_WINDOW_MS);

  const itemIds = listItemIds(
    entries.map((entry) => entry.id),
    breaks,
  );

  const remove = (entryId: string): void => {
    const entry = entries.find((existing) => existing.id === entryId);
    if (entry === undefined) return;
    const precedingIds = listIdsBefore(itemIds, entryId, removedEarlier.current);
    removedEarlier.current.push({ id: entryId, precedingIds });
    const wasRemoved = removeEntry.mutateAsync({ setlistId, entryId, precedingIds }).then(
      () => true,
      () => {
        onFailure('setlist.failure.remove');
        offer.withdraw(removed);
        return false;
      },
    );
    const removed: RemovedEntry = { entry, precedingIds, wasRemoved };
    offer.present(removed);
  };

  const undo = (removed: RemovedEntry): void => {
    const { entry, precedingIds, wasRemoved } = removed;
    offer.withdraw(removed);
    precedingIds.push(...listIdsBefore(itemIds, entry.id, removedEarlier.current));
    restoreEntry.mutateAsync({ setlistId, entry, precedingIds, wasRemoved }).then(
      ({ stored, isPlaced }) => {
        recordStoredId(removedEarlier.current, entry.id, stored.id);
        if (isPlaced) return;
        onFailure('setlist.failure.reorder');
        refetchOnceWritesSettle(
          queryClient,
          setlistKeys.entryMutation(),
          setlistKeys.entriesOf(setlistId),
        );
      },
      async () => {
        const isRemoved = await wasRemoved;
        if (isRemoved) onFailure('setlist.failure.restore');
      },
    );
  };

  return { offered: offer.offered, remove, undo };
}
