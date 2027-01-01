/** @Feature setlists */

import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead, useBandRow } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { BandChange } from '../band/change-waiter.utils';
import type { Identified } from './repeated-creation.core';
import {
  linkToSession,
  selectNextSessionPlace,
  selectSetlistsOfSession,
  summarizeSetlists,
  unlinkFromSession,
} from './setlists.utils';

export type SetlistSummary = BandRow<'setlists'>;

function useSetlistSummaries(): readonly SetlistSummary[] {
  const { collections } = readBand();
  const { data: setlists } = useLiveQuery((query) =>
    query.from({ setlist: collections.setlists }).orderBy(({ setlist }) => setlist.id),
  );
  const { data: rows } = useLiveQuery((query) =>
    query
      .from({ entry: collections.setlistEntries })
      .orderBy(({ entry }) => entry.position)
      .orderBy(({ entry }) => entry.id),
  );
  const { data: knownEntries } = useBandRead(['setlistEntries'], rows);
  return useMemo(() => summarizeSetlists(setlists, knownEntries), [setlists, knownEntries]);
}

// @FollowsBlueprint query-band-read
export function useSetlistsList() {
  const setlists = useSetlistSummaries();
  return useBandRead(
    ['setlists'],
    useMemo(() => ({ setlists }), [setlists]),
  );
}

// @FollowsBlueprint query-band-read
export function useSetlistsBySession(sessionId: string) {
  const setlists = useSetlistSummaries();
  return useBandRead(
    ['setlists'],
    useMemo(
      () => ({ setlists: selectSetlistsOfSession(setlists, sessionId) }),
      [setlists, sessionId],
    ),
  );
}

// @FollowsBlueprint query-band-read
export function useSetlist(setlistId: string) {
  const { collections } = readBand();
  const { data: setlist } = useLiveQuery((query) =>
    query
      .from({ setlist: collections.setlists })
      .where(({ setlist: row }) => eq(row.id, setlistId))
      .findOne(),
  );
  return useBandRow(
    ['setlists'],
    useMemo(() => (setlist === undefined ? undefined : { setlist }), [setlist]),
    { page: { collection: 'setlists', key: setlistId } },
  );
}

interface NewSetlist {
  readonly name: string;
  readonly sessionId: string | null;
}

interface SessionLink {
  readonly setlistId: string;
  readonly sessionId: string;
}

// @FollowsBlueprint query-band-change
export function createSetlist({ id, name, sessionId }: Identified<NewSetlist>): BandChange {
  const { setlists } = readBand().collections;
  return changeBand('createSetlist', () => {
    const sessionPlaces =
      sessionId === null ? [] : [selectNextSessionPlace(setlists.toArray, sessionId)];
    setlists.insert({
      id,
      name,
      kind: 'manual',
      status: 'locked',
      songCount: 0,
      songIds: [],
      sessionIds: sessionPlaces.map((place) => place.sessionId),
      targetSongCount: null,
      sessionPlaces,
      spotifyPlaylist: null,
    });
  });
}

export function useCreateSetlist() {
  return useBandChange(createSetlist, { content: ['name'] });
}

interface SetlistRename {
  readonly setlistId: string;
  readonly name: string;
  readonly nameSeen: string;
}

// @FollowsBlueprint query-band-change
export function useRenameSetlist() {
  const { setlists } = readBand().collections;
  return useBandChange(({ setlistId, name, nameSeen }: SetlistRename) =>
    changeBandRow('renameSetlist', 'setlists', setlistId, {
      patch: { name },
      draw: () => {
        setlists.update(setlistId, (setlist) => {
          Object.assign(setlist, { name });
        });
      },
      seen: { name: nameSeen },
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteSetlist() {
  const { setlists } = readBand().collections;
  return useBandChange(({ setlistId }: { readonly setlistId: string }) =>
    changeBand('deleteSetlist', () => {
      const isListed = setlists.has(setlistId);
      if (isListed) setlists.delete(setlistId);
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useLinkSetlistToSession() {
  const { setlists } = readBand().collections;
  return useBandChange(({ setlistId, sessionId }: SessionLink) =>
    changeBandRow('linkSetlist', 'setlists', setlistId, {
      patch: {},
      draw: () => {
        const place = selectNextSessionPlace(setlists.toArray, sessionId);
        setlists.update(setlistId, (setlist) => {
          Object.assign(setlist, linkToSession(setlist, place));
        });
      },
      seen: 'as-shown',
      input: { sessionId },
    }),
  );
}

// @FollowsBlueprint query-band-change
export function unlinkSetlist({ setlistId, sessionId }: SessionLink): BandChange {
  const { setlists } = readBand().collections;
  return changeBandRow('unlinkSetlist', 'setlists', setlistId, {
    patch: {},
    draw: () => {
      setlists.update(setlistId, (setlist) => {
        Object.assign(setlist, unlinkFromSession(setlist, sessionId));
      });
    },
    seen: 'as-shown',
    input: { sessionId },
  });
}

export function useUnlinkSetlistFromSession() {
  return useBandChange(unlinkSetlist);
}
