/** @Feature takes */

import { type JSX, useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollList } from '../atoms/ScrollList';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { useTakesOfSession } from '../../lib/queries/takes.queries';
import { takeQueue } from '../../lib/take-queue.setup';
import { toSongCard } from '../../routes/catalog/catalog-page.core';
import {
  findSelectedTake,
  groupTakesBySong,
  toggleTakeSelection,
} from '../../routes/sessions/session-page.core';
import { SongCard } from './SongCard';
import { mergePendingTakes } from './take-list.core';
import { TakeList } from './TakeList';
import { TakeSheet } from './TakeSheet';

export interface SessionTakesProps {
  readonly sessionId: string;
}

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint organism-query-owning
export function SessionTakes({ sessionId }: SessionTakesProps): JSX.Element {
  const { t } = useTranslation();
  const takesQuery = useTakesOfSession(sessionId);
  const songsQuery = useSongsList();
  const sessionsQuery = useSessionsList();
  const queued = useSyncExternalStore(takeQueue.subscribe, takeQueue.read, takeQueue.readOnServer);
  const [selectedTakeId, setSelectedTakeId] = useState<string | null>(null);

  const serverTakes = takesQuery.data?.takes ?? NO_ROWS;
  const sessions = sessionsQuery.data?.sessions ?? NO_ROWS;
  const songsById = useMemo(
    () => new Map((songsQuery.data?.songs ?? NO_ROWS).map((song) => [song.id, song])),
    [songsQuery.data],
  );
  const queuedHere = useMemo(
    () => queued.map((entry) => entry.take).filter((take) => take.sessionId === sessionId),
    [queued, sessionId],
  );
  const groups = useMemo(
    () =>
      groupTakesBySong(
        [...serverTakes, ...queuedHere],
        (songId) => songsById.get(songId)?.title ?? '',
      ),
    [serverTakes, queuedHere, songsById],
  );
  const selectedTake = findSelectedTake(serverTakes, selectedTakeId);
  const closeTake = (): void => setSelectedTakeId(null);

  return (
    <section className="flex flex-col gap-3">
      {takesQuery.isError ? (
        <p className="m-0 text-meta text-danger" role="alert">
          {t('common.loadFailed')}
        </p>
      ) : null}
      {takesQuery.isLoading ? (
        <p className="m-0 text-meta text-ink-soft italic">{t('common.loading')}</p>
      ) : null}
      {groups.length === 0 && !takesQuery.isLoading ? (
        <p className="m-0 text-meta text-ink-soft">{t('sessions.noTakeYet')}</p>
      ) : null}
      {groups.length === 0 ? null : (
        <ScrollList isMovedByPage label={t('sessions.takesTitle')} className="flex flex-col gap-3">
          {groups.map((group) => {
            const song = songsById.get(group.songId);
            return (
              <li key={group.songId} className="flex flex-col gap-1.5">
                {song === undefined ? null : <SongCard {...toSongCard(song, song.artist)} />}
                <TakeList
                  page="session"
                  rows={mergePendingTakes(
                    serverTakes.filter((take) => take.songId === group.songId),
                    queuedHere,
                    group.songId,
                  )}
                  sessions={sessions}
                  selectedTakeId={selectedTakeId}
                  onSelect={(takeId) =>
                    setSelectedTakeId(toggleTakeSelection(selectedTakeId, takeId))
                  }
                  onRetry={(takeId) => void takeQueue.retry(takeId)}
                />
              </li>
            );
          })}
        </ScrollList>
      )}
      {selectedTake === null ? null : (
        <TakeSheet
          key={selectedTake.id}
          take={selectedTake}
          songTitle={songsById.get(selectedTake.songId)?.title ?? t('takes.player.title')}
          onClose={closeTake}
        />
      )}
    </section>
  );
}
