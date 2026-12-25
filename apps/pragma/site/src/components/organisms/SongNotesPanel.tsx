/** @Feature songs */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { type SongNoteInput, selectSongNoteSections } from '../../routes/catalog/song-notes.core';
import { ButtonLink } from '../atoms/ButtonLink';
import { EmptyState } from '../molecules/EmptyState';
import { SongNotes } from '../molecules/SongNotes';
import { TextPreview } from '../molecules/TextPreview';

export interface SongNotesPanelProps {
  readonly song: SongNoteInput & { readonly id: string };
}

// @FollowsBlueprint organism-presentational
export function SongNotesPanel({ song }: SongNotesPanelProps): JSX.Element {
  const { t } = useTranslation();
  const hasNotes = selectSongNoteSections(song).length > 0;
  if (!hasNotes) {
    return (
      <EmptyState
        icon="edit"
        action={
          <ButtonLink
            to={`/catalog/${song.id}/edit?section=notes`}
            variant="quiet"
            size="sm"
            icon="edit"
          >
            {t('common.edit')}
          </ButtonLink>
        }
      >
        {t('catalog.noSongNotes')}
      </EmptyState>
    );
  }
  return (
    <TextPreview
      name={t('catalog.viewTabNotes')}
      className="min-h-24 computer-with-strip:min-h-22 grow basis-0 rounded-lg border border-rule p-4"
      firstLines={<SongNotes song={song} />}
      wholeText={<SongNotes song={song} />}
    />
  );
}
