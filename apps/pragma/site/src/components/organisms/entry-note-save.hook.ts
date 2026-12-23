/** @Feature setlists */

import { useState } from 'react';
import { SAID_BY_SCREEN } from '../../lib/failure-notice.core';
import { whenAnsweredOrKept } from '../../lib/outbox-saving.setup';
import { useUpdateSetlistEntry } from '../../lib/queries/setlist-entries.queries';
import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
import { type LatestTextSaveOutcome, useLatestTextSave } from '../molecules/latest-text-save.hook';
import { selectTextSaveDisplay, type TextSaveDisplay } from '../molecules/latest-text-save.utils';

export interface EntryNoteSave {
  readonly type: (text: string) => void;
  readonly flush: () => void;
  readonly display: TextSaveDisplay;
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
  const updateEntry = useUpdateSetlistEntry(SAID_BY_SCREEN);
  const [hasTyped, setHasTyped] = useState(false);
  const { type, flush, status } = useLatestTextSave({
    savedText,
    onSaved,
    save: (text) =>
      whenAnsweredOrKept(updateEntry.mutateAsync({ setlistId, entryId, notes: text })).catch(
        (error: unknown) => {
          reportEntryNoteSaveFailed(setlistId);
          throw error;
        },
      ),
  });
  return {
    type: (text) => {
      setHasTyped(true);
      type(text);
    },
    flush,
    display: selectTextSaveDisplay(status, hasTyped),
  };
}
