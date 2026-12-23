/** @Feature sessions */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { SongStatus } from '@domain/song-status.core';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { type SongCardSource, toSongCard } from '../../routes/catalog/catalog-page.core';
import { EmptyState } from '../molecules/EmptyState';
import { CatalogList } from './CatalogList';

export interface PracticeListedSong extends SongCardSource<SongStatus> {
  readonly artist: string;
}

export interface PracticeSongListProps {
  readonly songs: readonly PracticeListedSong[];
  readonly outcome: ReadOutcome;
}

// @FollowsBlueprint organism-presentational
export function PracticeSongList({ songs, outcome }: PracticeSongListProps): JSX.Element {
  const { t } = useTranslation();
  if (outcome !== 'read') return <ReadStatus outcome={outcome} />;
  if (songs.length === 0) {
    return <EmptyState icon="song">{t('sessions.practiceSongs.empty')}</EmptyState>;
  }
  return <CatalogList songs={songs.map((song) => toSongCard(song, song.artist))} />;
}
