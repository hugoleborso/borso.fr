/** @Feature setlists */

import { useReorderSetlist } from '../../lib/queries/setlist-entries.queries';
import {
  useDeleteSetlistBreak,
  useInsertSetlistBreak,
  useRenameSetlistBreak,
  useSetlistBreaks,
} from '../../lib/queries/setlist-breaks.queries';
import { listPlacedBreaks, listSetlistItems } from '../../lib/queries/setlist-items.queries';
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
  readonly rememberPlacement: (songIndex: number) => () => void;
}

export function useSetlistBreakActions(setlistId: string): SetlistBreakActions {
  const breaksQuery = useSetlistBreaks(setlistId);
  const insertBreak = useInsertSetlistBreak();
  const identifyCreation = useIdentifyCreation();
  const renameBreak = useRenameSetlistBreak();
  const deleteBreak = useDeleteSetlistBreak();
  const reorder = useReorderSetlist();
  const breaks = breaksQuery.data?.breaks;
  const putBreaksBackTo = (placed: readonly PlacedBreak[], songIndex: number) => (): void => {
    if (placed.length === 0) return;
    const entryIds = listSetlistItems(setlistId)
      .filter(({ kind }) => kind === 'song')
      .map(({ id }) => id);
    const orderedIds = listItemIds(
      entryIds,
      restoreBreakPlacement(listPlacedBreaks(setlistId), placed, songIndex),
    );
    reorder.mutate({ setlistId, entryIds: orderedIds });
  };
  return {
    listProps: {
      breaks,
      onAddBreakAfter: (afterEntryId) =>
        insertBreak.mutate(identifyCreation({ setlistId, afterEntryId })),
      onRenameBreak: (breakId, label) => renameBreak.mutate({ setlistId, breakId, label }),
      onRemoveBreak: (breakId) => deleteBreak.mutate({ setlistId, breakId }),
    },
    rememberPlacement: (songIndex) => putBreaksBackTo(breaks ?? NO_BREAK, songIndex),
  };
}
