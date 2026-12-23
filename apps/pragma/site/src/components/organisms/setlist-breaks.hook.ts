/** @Feature setlists */

import { useQueryClient } from '@tanstack/react-query';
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
import { listItemIds, type PlacedBreak, restoreBreakPlacement } from './setlist-breaks.core';
import { useIdentifyCreation } from '../../lib/queries/creation-id.queries';

const NO_BREAK: readonly PlacedBreak[] = [];

export interface SetlistBreakListProps {
  readonly breaks: readonly PlacedBreak[] | undefined;
  readonly onAddBreakAfter: (afterEntryId: string) => void;
  readonly onRenameBreak: (breakId: string, label: string) => void;
  readonly onRemoveBreak: (breakId: string) => void;
}

export interface SetlistBreakActions {
  readonly listProps: SetlistBreakListProps;
  readonly withdrawSong: (songIndex: number) => () => void;
  readonly rememberPlacement: (songIndex: number) => () => void;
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
  const putBreaksBackTo = (placed: readonly PlacedBreak[], songIndex: number) => (): void => {
    if (placed.length === 0) return;
    const cached = queryClient.getQueryData<EntriesCache>(setlistKeys.entriesOf(setlistId));
    const entryIds = (cached?.entries ?? []).map((entry) => entry.id);
    const currentBreaks =
      queryClient.getQueryData<{ readonly breaks: readonly SetlistBreak[] }>(
        setlistKeys.breaksOf(setlistId),
      )?.breaks ?? placed;
    const orderedIds = listItemIds(
      entryIds,
      restoreBreakPlacement(currentBreaks, placed, songIndex),
    );
    const undoBreaks = following.followReorder(setlistId, orderedIds);
    reorder.mutate({ setlistId, entryIds: orderedIds }, { onError: undoBreaks });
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
    rememberPlacement: (songIndex) => putBreaksBackTo(breaks ?? NO_BREAK, songIndex),
  };
}
