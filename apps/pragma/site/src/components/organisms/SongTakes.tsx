/** @Feature takes */

import { type JSX, useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { useTakesOfSong } from '../../lib/queries/takes.queries';
import { takeQueue } from '../../lib/take-queue.setup';
import { mergePendingTakes } from './take-list.core';
import { TakeList } from './TakeList';
import { TakeSheet } from './TakeSheet';

export interface SongTakesProps {
  readonly songId: string;
  readonly songTitle: string;
  readonly selectedTakeId: string | null;
  readonly onSelectTake: (takeId: string | null) => void;
  readonly isMovedByPage?: boolean;
}

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint organism-query-owning
export function SongTakes({
  songId,
  songTitle,
  selectedTakeId,
  onSelectTake,
  isMovedByPage = true,
}: SongTakesProps): JSX.Element {
  const { t } = useTranslation();
  const takesQuery = useTakesOfSong(songId);
  const sessionsQuery = useSessionsList();
  const queued = useSyncExternalStore(takeQueue.subscribe, takeQueue.read, takeQueue.readOnServer);

  const serverTakes = takesQuery.data?.takes ?? NO_ROWS;
  const sessions = sessionsQuery.data?.sessions ?? NO_ROWS;
  const rows = useMemo(
    () =>
      mergePendingTakes(
        serverTakes,
        queued.map((entry) => entry.take),
        songId,
      ),
    [serverTakes, queued, songId],
  );
  const selectedTake = serverTakes.find((take) => take.id === selectedTakeId) ?? null;

  return (
    <>
      {takesQuery.isError ? (
        <p className="text-danger text-meta m-0 mb-2" role="alert">
          {t('common.loadFailed')}
        </p>
      ) : null}
      {takesQuery.isLoading ? (
        <p className="text-ink-soft italic text-meta m-0">{t('common.loading')}</p>
      ) : (
        <TakeList
          page="song"
          isMovedByPage={isMovedByPage}
          rows={rows}
          sessions={sessions}
          selectedTakeId={selectedTakeId}
          onSelect={onSelectTake}
          onRetry={(takeId) => void takeQueue.retry(takeId)}
        />
      )}
      {selectedTake === null ? null : (
        <TakeSheet
          key={selectedTake.id}
          take={selectedTake}
          songTitle={songTitle}
          onClose={() => onSelectTake(null)}
        />
      )}
    </>
  );
}
