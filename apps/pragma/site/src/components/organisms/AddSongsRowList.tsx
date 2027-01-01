/** @Feature setlists */

import type { CoverTile } from '@domain/source-track.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { PickableSongRow } from '../molecules/PickableSongRow';
import type { AddSongsRow, CandidateSong, selectAddSongsEmptyMessageKey } from './add-songs.core';

interface ListedSong extends CandidateSong {
  readonly deezerAlbumId: string | null;
  readonly sourceTracks: readonly CoverTile[];
}

export interface AddSongsRowListProps {
  readonly rows: readonly AddSongsRow<ListedSong>[];
  readonly emptyMessageKey: ReturnType<typeof selectAddSongsEmptyMessageKey>;
  readonly isDisabled: boolean;
  readonly onToggle: (songId: string) => void;
}

const POSITION_DIGITS = 2;

// @FollowsBlueprint organism-presentational
export function AddSongsRowList({
  rows,
  emptyMessageKey,
  isDisabled,
  onToggle,
}: AddSongsRowListProps): JSX.Element {
  const { t } = useTranslation();
  const describeRow = (row: AddSongsRow<ListedSong>): string =>
    row.positionInSetlist === null
      ? row.song.artist
      : t('setlist.addSongsAlreadyIn', {
          position: String(row.positionInSetlist).padStart(POSITION_DIGITS, '0'),
        });
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map((row) => (
        <li key={row.song.id}>
          <PickableSongRow
            title={row.song.title}
            detail={describeRow(row)}
            deezerAlbumId={row.song.deezerAlbumId}
            sourceTracks={row.song.sourceTracks}
            pickNumber={row.pickNumber}
            isAlreadyIn={row.positionInSetlist !== null}
            // eslint-disable-next-line borso/row-waits-for-itself -- the ticks are the fields of one form, and the whole form is leaving
            isDisabled={isDisabled}
            onToggle={() => onToggle(row.song.id)}
          />
        </li>
      ))}
      {emptyMessageKey === null ? null : (
        <li className="px-1 py-4 text-meta text-ink-soft">{t(emptyMessageKey)}</li>
      )}
    </ul>
  );
}
