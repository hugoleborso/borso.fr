/** @Feature setlists */

import { useState } from 'react';
import { useUpdateSetlistEntry } from '../../lib/queries/setlist-entries.queries';
import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
import { type LatestTextSaveOutcome, useLatestTextSave } from '../molecules/latest-text-save.hook';
import { selectTextSaveDisplay, type TextSaveDisplay } from '../molecules/latest-text-save.utils';

export interface EntryNoteSave {
  readonly type: (text: string) => void;
  readonly flush: () => void;
  readonly retry: () => void;
  readonly display: TextSaveDisplay;
  readonly error: unknown;
}

export interface EntryNote {
  readonly setlistId: string;
  readonly entryId: string;
  readonly savedText: string;
  readonly onSaved?: (outcome: LatestTextSaveOutcome) => void;
}

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useEntryNoteSave({
  setlistId,
  entryId,
  savedText,
  onSaved,
}: EntryNote): EntryNoteSave {
  const updateEntry = useUpdateSetlistEntry();
  const [hasTyped, setHasTyped] = useState(false);
  const { type, flush, retry, status } = useLatestTextSave({
    savedText,
    onSaved,
    save: (text, seenText) =>
      updateEntry
        .mutateAsync({
          setlistId,
          entryId,
          notes: text,
          // Stryker disable next-line StringLiteral: equivalent mutant, the compiler refuses any other string and readSubject skips a seen that is no object, so the request sent is the same.
          seen: seenText === null ? 'as-shown' : { notes: seenText },
        })
        .catch((error: unknown) => {
          reportEntryNoteSaveFailed(setlistId);
          throw error;
        }),
  });
  return {
    type: (text) => {
      setHasTyped(true);
      type(text);
    },
    flush,
    retry,
    display: selectTextSaveDisplay(status, hasTyped),
    error: updateEntry.error,
  };
}
