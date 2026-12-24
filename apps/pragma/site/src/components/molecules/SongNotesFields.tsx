/** @Feature songs */

import { SONG_NOTE_MAX_LENGTH } from '@domain/input-limits.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { Textarea } from '../atoms/Textarea';

const LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';

interface SongNotesFieldsProps {
  readonly structureNotes: string;
  readonly gimmickNotes: string;
  readonly notes: string;
  readonly onStructureChange: (value: string) => void;
  readonly onGimmickChange: (value: string) => void;
  readonly onNotesChange: (value: string) => void;
}

const STRUCTURE_ROWS = 2;
const GIMMICK_ROWS = 3;
const FIELD_CLASS = 'flex min-h-17 flex-col gap-1';
const SHORT_FIELD_CLASS = composeClassName(FIELD_CLASS, 'shrink');

// @FollowsBlueprint molecule-presentational
export function SongNotesFields(props: SongNotesFieldsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-4">
      <div className={SHORT_FIELD_CLASS}>
        <label className={LABEL_CLASS} htmlFor="song-structure-notes">
          {t('catalog.notesStructure')}
        </label>
        <Textarea
          id="song-structure-notes"
          value={props.structureNotes}
          onChange={(event) => props.onStructureChange(event.target.value)}
          rows={STRUCTURE_ROWS}
          className="min-h-0"
          maxLength={SONG_NOTE_MAX_LENGTH}
        />
      </div>
      <div className={SHORT_FIELD_CLASS}>
        <label className={LABEL_CLASS} htmlFor="song-gimmick-notes">
          {t('catalog.notesGimmicks')}
        </label>
        <Textarea
          id="song-gimmick-notes"
          value={props.gimmickNotes}
          onChange={(event) => props.onGimmickChange(event.target.value)}
          rows={GIMMICK_ROWS}
          className="min-h-0"
          maxLength={SONG_NOTE_MAX_LENGTH}
        />
      </div>
      <div className={composeClassName(FIELD_CLASS, 'flex-1')}>
        <label className={LABEL_CLASS} htmlFor="song-free-notes">
          {t('catalog.notesFree')}
        </label>
        <Textarea
          id="song-free-notes"
          value={props.notes}
          onChange={(event) => props.onNotesChange(event.target.value)}
          className="min-h-0 flex-1"
          maxLength={SONG_NOTE_MAX_LENGTH}
        />
      </div>
    </div>
  );
}
