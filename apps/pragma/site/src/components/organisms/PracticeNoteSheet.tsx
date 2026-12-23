/** @Feature practice-mode */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { SetlistEntryNotesField } from '../molecules/SetlistEntryNotesField';
import { useSetlistEntryForm } from '../molecules/setlist-entry-form.hook';
import { Sheet } from '../molecules/Sheet';
import { TextSaveStatus } from '../molecules/TextSaveStatus';
import { useEntryNoteSave } from './entry-note-save.hook';

export interface PracticeNoteEntry {
  readonly id: string;
  readonly keyOverride: string | null;
  readonly capo: number | null;
  readonly notes: string;
}

export interface PracticeNoteSheetProps {
  readonly setlistId: string;
  readonly entry: PracticeNoteEntry;
  readonly songTitle: string;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-form
export function PracticeNoteSheet(props: PracticeNoteSheetProps): JSX.Element {
  const { t } = useTranslation();
  const { entry } = props;
  const form = useSetlistEntryForm({
    keyOverride: entry.keyOverride ?? '',
    capo: entry.capo === null ? '' : String(entry.capo),
    notes: entry.notes,
  });
  const notesSave = useEntryNoteSave({
    setlistId: props.setlistId,
    entryId: entry.id,
    savedText: entry.notes,
  });
  const close = (): void => {
    notesSave.flush();
    props.onClose();
  };
  const title = t('practice.noteTitle', { title: props.songTitle });

  return (
    <Sheet title={title} label={title} onClose={close}>
      <div className="flex flex-col gap-1">
        <SetlistEntryNotesField form={form} isFocusedOnOpen onType={notesSave.type} />
        <TextSaveStatus
          display={notesSave.display}
          error={notesSave.error}
          onRetry={notesSave.flush}
        />
      </div>
    </Sheet>
  );
}
