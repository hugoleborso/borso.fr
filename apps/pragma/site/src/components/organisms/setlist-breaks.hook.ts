/** @Feature setlists */

import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useReorderSetlist } from '../../lib/queries/setlist-entries.queries';
import { setlistKeys } from '../../lib/queries/setlists.queries';
import type { EntriesCache } from '../../lib/queries/setlists.utils';
import {
  type SetlistBreak,
  useBreaksFollowingEntries,
  useDeleteSetlistBreak,
  useInsertSetlistBreak,
  useRenameSetlistBreak,
  useSetlistBreaks,
} from '../../lib/queries/setlist-breaks.queries';
import {
  arrangeStored,
  listIdsBefore,
  listItemIds,
  type PlacedBreak,
  placeIdAfter,
  type RemovedItem,
} from './setlist-breaks.core';
import { useIdentifyCreation } from '../../lib/queries/creation-id.queries';

const NO_BREAK: readonly PlacedBreak[] = [];

export interface SetlistBreakListProps {
  readonly breaks: readonly PlacedBreak[] | undefined;
  readonly onAddBreakAfter: (afterEntryId: string) => void;
  readonly onRenameBreak: (breakId: string, label: string) => void;
  readonly onRemoveBreak: (breakId: string) => void;
}

export interface ReturnedSong {
  readonly takeBreaksBack: () => void;
  readonly sendOrder: () => void;
  readonly settleOrder: () => Promise<void>;
}

export interface SetlistBreakActions {
  readonly listProps: SetlistBreakListProps;
  readonly withdrawSong: (songIndex: number) => () => void;
  readonly rememberPlace: (entryId: string) => readonly string[];
  readonly returnSong: (entryId: string, precedingIds: readonly string[]) => ReturnedSong;
}

export function useSetlistBreakActions(setlistId: string): SetlistBreakActions {
  const breaksQuery = useSetlistBreaks(setlistId);
  const insertBreak = useInsertSetlistBreak();
  const identifyCreation = useIdentifyCreation();
  const renameBreak = useRenameSetlistBreak();
  const deleteBreak = useDeleteSetlistBreak();
  const following = useBreaksFollowingEntries();
  const queryClient = useQueryClient();
  const reorder = useReorderSetlist();
  const breaks = breaksQuery.data?.breaks;
  const removedEarlier = useRef<readonly RemovedItem[]>([]);
  const storeOrder = (entryIds: string[]): void => {
    const takeBreaksBack = following.followReorder(setlistId, entryIds);
    reorder.mutateAsync({ setlistId, entryIds }).catch(takeBreaksBack);
  };
  const readAgainWhatIsStale = async (): Promise<void> => {
    const itemKeys = [setlistKeys.entriesOf(setlistId), setlistKeys.breaksOf(setlistId)];
    const stale = itemKeys.filter((key) => queryClient.getQueryState(key)?.isInvalidated);
    await Promise.all(stale.map((queryKey) => queryClient.refetchQueries({ queryKey })));
  };
  const listShownIds = (): string[] => {
    const shown = queryClient.getQueryData<EntriesCache>(setlistKeys.entriesOf(setlistId));
    const placed = queryClient.getQueryData<{ readonly breaks: readonly SetlistBreak[] }>(
      setlistKeys.breaksOf(setlistId),
    );
    return listItemIds(
      (shown?.entries ?? []).map((entry) => entry.id),
      placed?.breaks ?? NO_BREAK,
    );
  };
  return {
    listProps: {
      breaks,
      onAddBreakAfter: (afterEntryId) =>
        insertBreak.mutate(identifyCreation({ setlistId, afterEntryId })),
      onRenameBreak: (breakId, label) => renameBreak.mutate({ setlistId, breakId, label }),
      onRemoveBreak: (breakId) => deleteBreak.mutate({ setlistId, breakId }),
    },
    withdrawSong: (songIndex) => following.withdrawSong(setlistId, songIndex),
    rememberPlace: (entryId) => {
      const precedingIds = listIdsBefore(listShownIds(), entryId, removedEarlier.current);
      removedEarlier.current = [...removedEarlier.current, { id: entryId, precedingIds }];
      return precedingIds;
    },
    returnSong: (entryId, precedingIds) => {
      const hasBreaks = breaks !== undefined && breaks.length > 0;
      return {
        takeBreaksBack: following.followReorder(
          setlistId,
          placeIdAfter(listShownIds(), entryId, precedingIds),
        ),
        sendOrder: () => {
          if (hasBreaks) storeOrder(listShownIds());
        },
        settleOrder: async () => {
          const shownIds = listShownIds();
          await readAgainWhatIsStale();
          const storedIds = listShownIds();
          const order = arrangeStored(storedIds, shownIds, removedEarlier.current);
          const isStoredInPlace = order.every((id, index) => id === storedIds[index]);
          if (hasBreaks || !isStoredInPlace) storeOrder(order);
        },
      };
    },
  };
}
