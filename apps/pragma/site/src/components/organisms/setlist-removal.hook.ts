/** @Feature setlists */

import { useBreaksFollowingEntries } from '../../lib/queries/setlist-breaks.queries';
import {
  useDeleteSetlistEntry,
  useRestoreSetlistEntry,
} from '../../lib/queries/setlist-entries.queries';
import type { MinimalSetlistEntry } from '../../lib/queries/setlists.utils';
import { useTimedOffer } from '../molecules/timed-offer.hook';
import { listItemIds, type PlacedBreak } from './setlist-breaks.core';

const UNDO_WINDOW_MS = 6_000;

export type SetlistRemovalFailureKey = 'setlist.failure.remove' | 'setlist.failure.restore';

export interface RemovedEntry {
  readonly entry: MinimalSetlistEntry;
  readonly precedingIds: readonly string[];
  readonly wasRemoved: Promise<boolean>;
}

export interface SetlistRemoval {
  readonly offered: RemovedEntry | null;
  readonly remove: (entryId: string) => void;
  readonly undo: (removed: RemovedEntry) => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useSetlistRemoval(
  setlistId: string,
  entries: readonly MinimalSetlistEntry[],
  breaks: readonly PlacedBreak[],
  onFailure: (key: SetlistRemovalFailureKey) => void,
): SetlistRemoval {
  const removeEntry = useDeleteSetlistEntry();
  const restoreEntry = useRestoreSetlistEntry();
  const following = useBreaksFollowingEntries();
  const offer = useTimedOffer<RemovedEntry>(UNDO_WINDOW_MS);

  const remove = (entryId: string): void => {
    const index = entries.findIndex((entry) => entry.id === entryId);
    const entry = entries[index];
    if (entry === undefined) return;
    const failRemoval = following.withdrawSong(setlistId, index, () =>
      onFailure('setlist.failure.remove'),
    );
    const wasRemoved = removeEntry.mutateAsync({ setlistId, entryId }).then(
      () => true,
      () => {
        failRemoval();
        offer.withdraw(removed);
        return false;
      },
    );
    const itemIds = listItemIds(
      entries.map((existing) => existing.id),
      breaks,
    );
    const removed: RemovedEntry = {
      entry,
      precedingIds: itemIds.slice(0, itemIds.indexOf(entryId)),
      wasRemoved,
    };
    offer.present(removed);
  };

  const undo = (removed: RemovedEntry): void => {
    const { entry, precedingIds, wasRemoved } = removed;
    offer.withdraw(removed);
    const songIndex = entries.findLastIndex(({ id }) => precedingIds.includes(id)) + 1;
    const failReturn = following.returnSong(
      setlistId,
      songIndex,
      precedingIds,
      () =>
        void wasRemoved.then((isRemoved) => {
          if (isRemoved) onFailure('setlist.failure.restore');
        }),
    );
    restoreEntry.mutateAsync({ setlistId, entry, precedingIds, wasRemoved }).catch(failReturn);
  };

  return { offered: offer.offered, remove, undo };
}
