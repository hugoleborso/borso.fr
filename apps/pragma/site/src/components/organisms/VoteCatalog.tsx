/** @Feature setlist-voting */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollList } from '../atoms/ScrollList';
import {
  isSongNewSinceLastScore,
  judgeStep,
  type PointStep,
  readGivenPoints,
  readIntentPoints,
  type ReleaseIntent,
} from '../../routes/setlists/vote-deck.core';
import { VoteCatalogRow } from '../molecules/VoteCatalogRow';
import type { DeckSong } from './VoteDeck';

export interface VoteCatalogProps {
  readonly songs: readonly DeckSong[];
  readonly lastScoredAt: string | null;
  readonly remainingPoints: number;
  readonly pointsBySongId: Readonly<Record<string, number>>;
  readonly onScore: (songId: string, points: number) => void;
  readonly onExhausted: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function VoteCatalog({
  songs,
  lastScoredAt,
  remainingPoints,
  pointsBySongId,
  onScore,
  onExhausted,
}: VoteCatalogProps): JSX.Element {
  const { t } = useTranslation();

  const applyStep: Readonly<
    Record<ReleaseIntent['kind'], (songId: string, points: number) => void>
  > = {
    refused: () => {
      onExhausted();
    },
    return: () => undefined,
    score: (songId, points) => {
      onScore(songId, points);
    },
  };

  if (songs.length === 0) {
    return <p className="px-4 text-ink-soft sm:px-9">{t('voting.deckDone')}</p>;
  }

  return (
    <ScrollList isMovedByPage className="flex flex-col px-4 py-0 sm:px-9">
      {songs.map((song) => {
        const points = readGivenPoints(pointsBySongId, song.id);
        return (
          <VoteCatalogRow
            key={song.id}
            title={song.title}
            artist={song.artist}
            deezerAlbumId={song.deezerAlbumId}
            points={points}
            remainingPoints={remainingPoints}
            isNew={isSongNewSinceLastScore(song, lastScoredAt, points)}
            onStep={(step: PointStep) => {
              const intent = judgeStep(points, remainingPoints, step);
              applyStep[intent.kind](song.id, readIntentPoints(intent));
            }}
          />
        );
      })}
    </ScrollList>
  );
}
