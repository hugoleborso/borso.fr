/** @Feature setlists */

import {
  useBreaksFollowingEntries,
  useDeleteSetlistBreak,
  useInsertSetlistBreak,
  useRenameSetlistBreak,
  useSetlistBreaks,
} from '../../lib/queries/setlist-breaks.queries';
import type { PlacedBreak } from './setlist-breaks.core';

const NO_BREAK: readonly PlacedBreak[] = [];

export interface SetlistBreakListProps {
  readonly breaks: readonly PlacedBreak[];
  readonly onAddBreakAfter: (afterEntryId: string) => void;
  readonly onRenameBreak: (breakId: string, label: string) => void;
  readonly onRemoveBreak: (breakId: string) => void;
}

export interface SetlistBreakActions {
  readonly listProps: SetlistBreakListProps;
  readonly withdrawSong: (songIndex: number, onFailure: () => void) => () => void;
  readonly returnSong: (
    songIndex: number,
    precedingIds: readonly string[],
    onFailure: () => void,
  ) => () => void;
}

export function useSetlistBreakActions(
  setlistId: string,
  onFailure: () => void,
): SetlistBreakActions {
  const breaksQuery = useSetlistBreaks(setlistId);
  const insertBreak = useInsertSetlistBreak();
  const renameBreak = useRenameSetlistBreak();
  const deleteBreak = useDeleteSetlistBreak();
  const following = useBreaksFollowingEntries();
  return {
    listProps: {
      breaks: breaksQuery.data?.breaks ?? NO_BREAK,
      onAddBreakAfter: (afterEntryId) =>
        void insertBreak.mutateAsync({ setlistId, afterEntryId }).catch(onFailure),
      onRenameBreak: (breakId, label) =>
        void renameBreak.mutateAsync({ setlistId, breakId, label }).catch(onFailure),
      onRemoveBreak: (breakId) =>
        void deleteBreak.mutateAsync({ setlistId, breakId }).catch(onFailure),
    },
    withdrawSong: (songIndex, onRemoveFailed) =>
      following.withdrawSong(setlistId, songIndex, onRemoveFailed),
    returnSong: (songIndex, precedingIds, onReturnFailed) =>
      following.returnSong(setlistId, songIndex, precedingIds, onReturnFailed),
  };
}
