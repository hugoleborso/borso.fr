/** @Feature setlists */

import { useRef } from 'react';
import {
  useDeleteSetlistBreak,
  useInsertSetlistBreak,
  useRenameSetlistBreak,
  useSetlistBreaks,
} from '../../lib/queries/setlist-breaks.queries';
import { listSetlistItems } from '../../lib/queries/setlist-items.queries';
import { listIdsBefore, type PlacedBreak, type RemovedItem } from './setlist-breaks.core';
import { useIdentifyCreation } from '../../lib/queries/creation-id.queries';

export interface SetlistBreakListProps {
  readonly breaks: readonly PlacedBreak[] | undefined;
  readonly onAddBreakAfter: (afterEntryId: string) => void;
  readonly onRenameBreak: (breakId: string, label: string, labelSeen: string) => void;
  readonly onRemoveBreak: (breakId: string) => void;
}

export interface SetlistBreakActions {
  readonly listProps: SetlistBreakListProps;
  readonly rememberPlace: (entryId: string) => readonly string[];
}

export function useSetlistBreakActions(setlistId: string): SetlistBreakActions {
  const breaksQuery = useSetlistBreaks(setlistId);
  const insertBreak = useInsertSetlistBreak();
  const identifyCreation = useIdentifyCreation();
  const renameBreak = useRenameSetlistBreak();
  const deleteBreak = useDeleteSetlistBreak();
  const removedEarlier = useRef<readonly RemovedItem[]>([]);
  return {
    listProps: {
      breaks: breaksQuery.data?.breaks,
      onAddBreakAfter: (afterEntryId) =>
        insertBreak.mutate(identifyCreation({ setlistId, afterEntryId })),
      onRenameBreak: (breakId, label, labelSeen) =>
        renameBreak.mutate({ setlistId, breakId, label, labelSeen }),
      onRemoveBreak: (breakId) => deleteBreak.mutate({ setlistId, breakId }),
    },
    rememberPlace: (entryId) => {
      const shownIds = listSetlistItems(setlistId).map(({ id }) => id);
      const precedingIds = listIdsBefore(shownIds, entryId, removedEarlier.current);
      removedEarlier.current = [...removedEarlier.current, { id: entryId, precedingIds }];
      return precedingIds;
    },
  };
}
