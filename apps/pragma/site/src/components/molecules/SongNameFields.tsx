/** @Feature songs */

import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '../atoms/Input';
import { LabelledField } from '../atoms/LabelledField';

export interface SongNameFieldsProps {
  readonly title: string;
  readonly artist: string;
  readonly onTitleChange: (title: string) => void;
  readonly onArtistChange: (artist: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function SongNameFields(props: SongNameFieldsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="grid shrink-0 grid-cols-2 gap-3">
      <LabelledField id="song-title" label={t('catalog.songTitle')}>
        <Input
          id="song-title"
          type="text"
          value={props.title}
          onChange={(event) => props.onTitleChange(event.target.value)}
          required
          maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
        />
      </LabelledField>
      <LabelledField id="song-artist" label={t('catalog.artist')}>
        <Input
          id="song-artist"
          type="text"
          value={props.artist}
          onChange={(event) => props.onArtistChange(event.target.value)}
          maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
        />
      </LabelledField>
    </div>
  );
}
