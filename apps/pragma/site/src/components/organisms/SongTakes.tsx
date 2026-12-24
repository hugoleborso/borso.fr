/** @Feature takes */

import { type JSX, useMemo, useSyncExternalStore } from 'react';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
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
}

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint organism-query-owning
export function SongTakes({
  songId,
  songTitle,
  selectedTakeId,
  onSelectTake,
}: SongTakesProps): JSX.Element {
  const takesQuery = useTakesOfSong(songId);
  const sessionsQuery = useSessionsList();
  const queued = useSyncExternalStore(takeQueue.subscribe, takeQueue.read, takeQueue.readOnServer);

  const serverTakes = takesQuery.data?.takes ?? NO_ROWS;
  const rows = useMemo(
    () =>
      mergePendingTakes(
        serverTakes,
        queued.map((entry) => entry.take),
        songId,
      ),
    [serverTakes, queued, songId],
  );
  const outcome = selectReadOutcome([takesQuery]);
  const selectedTake = serverTakes.find((take) => take.id === selectedTakeId) ?? null;

  return (
    <>
      <TakeList
        page="song"
        rows={rows}
        sessions={sessionsQuery.data?.sessions}
        selectedTakeId={selectedTakeId}
        onSelect={onSelectTake}
        onRetry={(takeId) => void takeQueue.retry(takeId)}
        outcome={outcome}
      />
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
