/** @Feature setlist-voting */

import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import { joinKey } from '../band/band-lists.setup';
import { useBandRow } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import { buildPlainEntry, type ItemSeen } from './setlists.utils';
import { listSetlistItems, placeSetlistItems } from './setlist-items.queries';
import { buildVoteBoard } from './voting.utils';

// @FollowsBlueprint query-band-read
export function useVoteBoard(setlistId: string) {
  const { collections, memberId } = readBand();
  const { data: votes } = useLiveQuery((query) =>
    query
      .from({ vote: collections.setlistVotes })
      .where(({ vote }) => eq(vote.setlistId, setlistId)),
  );
  const { data: setlist } = useLiveQuery((query) =>
    query
      .from({ setlist: collections.setlists })
      .where(({ setlist: row }) => eq(row.id, setlistId))
      .findOne(),
  );
  return useBandRow(
    ['setlistVotes', 'setlists'],
    useMemo(
      () => (setlist === undefined ? undefined : buildVoteBoard(setlist, votes, memberId)),
      [setlist, votes, memberId],
    ),
    { page: { collection: 'setlists', key: setlistId }, ownerId: setlistId },
  );
}

export interface ScoreVariables {
  readonly songId: string;
  readonly points: number;
}

// @FollowsBlueprint query-band-change
export function useScoreSong(setlistId: string) {
  const { collections, memberId } = readBand();
  const { setlistVotes } = collections;
  return useBandChange(({ songId, points }: ScoreVariables) =>
    changeBand('scoreSong', () => {
      const key = joinKey(setlistId, memberId, songId);
      const isScored = setlistVotes.has(key);
      const updatedAt = new Date().toISOString();
      if (!isScored) {
        setlistVotes.insert({ setlistId, memberId, songId, points, updatedAt });
        return;
      }
      const isUnchanged = setlistVotes.get(key)?.points === points;
      if (isUnchanged) return;
      setlistVotes.update(key, (vote) => {
        Object.assign(vote, { points, updatedAt });
      });
    }),
  );
}

interface VoteStatusChange {
  readonly status: 'voting' | 'locked';
  readonly targetSongCount: number | null;
  readonly seen: SeenByAuthor<Pick<VoteStatusChange, 'status' | 'targetSongCount'>>;
}

// @FollowsBlueprint query-band-change
export function useSetVoteStatus(setlistId: string) {
  const { setlists } = readBand().collections;
  return useBandChange(({ status, targetSongCount, seen }: VoteStatusChange) => {
    const patch = targetSongCount === null ? { status } : { status, targetSongCount };
    return changeBandRow('setVoteStatus', 'setlists', setlistId, {
      patch,
      draw: () => {
        setlists.update(setlistId, (setlist) => {
          Object.assign(setlist, patch);
        });
      },
      seen,
    });
  });
}

export interface VoteClosing {
  readonly songIds: readonly string[];
  readonly itemsSeen: readonly ItemSeen[];
}

// @FollowsBlueprint query-band-change
export function useCloseVote(setlistId: string) {
  const { setlists, setlistEntries, setlistBreaks } = readBand().collections;
  const rowsOfKind = { song: setlistEntries, break: setlistBreaks };
  return useBandChange(({ songIds, itemsSeen }: VoteClosing) => {
    const entryIds = songIds.map(() => crypto.randomUUID());
    const seenIds = new Set(itemsSeen.map(({ id }) => id));
    return changeBandRow('closeVote', 'setlists', setlistId, {
      patch: {},
      draw: () => {
        setlists.update(setlistId, (setlist) => {
          Object.assign(setlist, { status: 'locked' });
        });
        const heldItems = listSetlistItems(setlistId);
        for (const { id, kind } of heldItems.filter((item) => seenIds.has(item.id))) {
          rowsOfKind[kind].delete(id);
        }
        for (const [position, songId] of songIds.entries()) {
          const id = entryIds[position] ?? crypto.randomUUID();
          setlistEntries.insert(buildPlainEntry({ id, setlistId, songId, position }));
        }
        const addedSince = heldItems.filter(({ id }) => !seenIds.has(id));
        placeSetlistItems([...entryIds, ...addedSince.map(({ id }) => id)]);
      },
      seen: { itemsSeen },
      input: { songIds, entryIds },
    });
  });
}
