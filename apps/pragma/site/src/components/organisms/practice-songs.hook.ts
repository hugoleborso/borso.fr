/** @Feature sessions */

import { useMemo, useState } from 'react';
import { findKnown, indexRows, type RowsById } from '../../lib/found-row.utils';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { followSaving } from '../../lib/saving-follow-up.setup';
import { useNavigateTo } from '../../lib/navigation.hook';
import { selectOwnSetlistId } from '../../lib/queries/practice-setlist.core';
import { useSavePracticeSongs } from '../../lib/queries/practice-songs.queries';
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
import { useIdentifyCreation } from '../../lib/queries/creation-id.queries';

const NO_SETLIST_IDS: readonly string[] = [];

export interface PracticeSongs<TSong extends PracticeListedSong> {
  readonly entriesBySetlistId: Readonly<Record<string, readonly PracticeSongsEntry[]>>;
  readonly outcome: ReadOutcome;
  readonly songsById: RowsById<TSong>;
  readonly songIds: readonly string[];
  readonly songs: readonly TSong[];
}

export function usePracticeSongs<TSong extends PracticeListedSong>(
  isPractice: boolean,
  setlists: readonly { readonly id: string }[],
  songs: readonly TSong[] | undefined,
): PracticeSongs<TSong> {
  const practiceEntries = useEntriesOfSetlists(
    isPractice ? setlists.map((setlist) => setlist.id) : NO_SETLIST_IDS,
  );
  const songsById = useMemo(() => indexRows(songs), [songs]);
  const songIds = listPracticeSongIds(setlists, practiceEntries.entriesBySetlistId);
  return {
    entriesBySetlistId: practiceEntries.entriesBySetlistId,
    outcome: practiceEntries.outcome,
    songsById,
    songIds,
    songs: songIds.flatMap((songId) => findKnown(songsById, songId) ?? []),
  };
}

export interface OrderPracticeSongs {
  readonly order: () => void;
  readonly isPending: boolean;
}

export function useOrderPracticeSongs(
  practice: LabelledSession & { readonly id: string },
  practiceSetlists: readonly PooledSetlist[],
  practiceSongs: Pick<
    PracticeSongs<PracticeListedSong>,
    'entriesBySetlistId' | 'songIds' | 'songsById'
  >,
): OrderPracticeSongs {
  const navigateTo = useNavigateTo();
  const labelOf = useSessionLabel();
  const saveSongs = useSavePracticeSongs();
  const identifyCreation = useIdentifyCreation();
  const [sentId, setSentId] = useState('');
  const order = (): void => {
    const variables = identifyCreation({
      practiceId: practice.id,
      setlistName: labelOf(practice),
      plan: planPracticeSongsSave({
        practiceId: practice.id,
        practiceSetlists,
        setlistIdsSeen: practiceSetlists.map(({ id }) => id),
        entriesBySetlistId: practiceSongs.entriesBySetlistId,
        songsById: practiceSongs.songsById,
        tickedSongIds: practiceSongs.songIds,
      }),
    });
    setSentId(variables.id);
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
  return { order, isPending: saveSongs.isPendingFor({ id: sentId, practiceId: practice.id }) };
}
