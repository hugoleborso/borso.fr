/** @Feature sessions */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { hasChangeFailed } from '../../lib/change-set-aside.utils';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { followSaving } from '../../lib/outbox-saving.setup';
import { useNavigateTo } from '../../lib/navigation.hook';
import { selectOwnSetlistId, useSavePracticeSongs } from '../../lib/queries/practice-songs.queries';
import { useEntriesOfSetlists } from '../../lib/queries/setlist-entries.queries';
import { type LabelledSession, useSessionLabel } from '../../lib/session-label.hook';
import {
  listPracticeSongIds,
  type PooledSetlist,
  type PracticeSongsEntry,
  planPracticeSongsSave,
} from '../../routes/sessions/practice-songs.core';
import { buildOrderAddressFromSession } from '../../routes/setlists/setlist-order.core';
import type { PracticeListedSong } from './PracticeSongList';

const NO_SETLIST_IDS: readonly string[] = [];

export interface PracticeSongs<TSong extends PracticeListedSong> {
  readonly entriesBySetlistId: Readonly<Record<string, readonly PracticeSongsEntry[]>>;
  readonly outcome: ReadOutcome;
  readonly songsById: Readonly<Record<string, TSong>>;
  readonly songIds: readonly string[];
  readonly songs: readonly TSong[];
}

export function usePracticeSongs<TSong extends PracticeListedSong>(
  isPractice: boolean,
  setlists: readonly { readonly id: string }[],
  songs: readonly TSong[],
): PracticeSongs<TSong> {
  const practiceEntries = useEntriesOfSetlists(
    isPractice ? setlists.map((setlist) => setlist.id) : NO_SETLIST_IDS,
  );
  const songsById = useMemo(
    () => Object.fromEntries(songs.map((song) => [song.id, song])),
    [songs],
  );
  const songIds = listPracticeSongIds(setlists, practiceEntries.entriesBySetlistId);
  return {
    entriesBySetlistId: practiceEntries.entriesBySetlistId,
    outcome: practiceEntries.outcome,
    songsById,
    songIds,
    songs: songIds.flatMap((songId) => songsById[songId] ?? []),
  };
}

export interface OrderPracticeSongs {
  readonly order: () => void;
  readonly isPending: boolean;
  readonly failure: string | null;
}

export function useOrderPracticeSongs(
  practice: LabelledSession & { readonly id: string },
  practiceSetlists: readonly PooledSetlist[],
  practiceSongs: Pick<PracticeSongs<PracticeListedSong>, 'entriesBySetlistId' | 'songIds'>,
): OrderPracticeSongs {
  const { t } = useTranslation();
  const navigateTo = useNavigateTo();
  const labelOf = useSessionLabel();
  const saveSongs = useSavePracticeSongs();
  const order = (): void => {
    const variables = {
      practiceId: practice.id,
      setlistName: labelOf(practice),
      plan: planPracticeSongsSave({
        practiceId: practice.id,
        practiceSetlists,
        entriesBySetlistId: practiceSongs.entriesBySetlistId,
        tickedSongIds: practiceSongs.songIds,
      }),
    };
    followSaving(saveSongs.mutateAsync(variables), {
      onSaved: () => {
        const ownSetlistId = selectOwnSetlistId(variables);
        if (ownSetlistId !== null) {
          navigateTo(buildOrderAddressFromSession(ownSetlistId, practice.id));
        }
      },
      onError: () => undefined,
    });
  };
  const hasOrderFailed = hasChangeFailed([saveSongs]);
  return {
    order,
    isPending: saveSongs.isPending,
    failure: hasOrderFailed ? t('sessions.practiceSongs.failure') : null,
  };
}
