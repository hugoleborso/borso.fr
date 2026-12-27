/** @Feature sessions */

import { orderSessionsForListing } from '@domain/session-schedule.core';
import { DEFAULT_CONCERT_PRIZE_ICON } from '@domain/concert-prize.core';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import type { api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead, useBandRow } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import { buildOptimisticSession, selectAskedApart } from './optimistic-session.core';
import type { Identified } from './repeated-creation.core';

export type SessionRecord = BandRow<'sessions'>;
export type ListedSession = SessionRecord;
type SessionCreateVariables = Identified<Parameters<typeof api.api.sessions.$post>[0]['json']>;
type SessionBody = Parameters<(typeof api.api.sessions)[':id']['$put']>[0]['json'];

type WithoutSeen<Body> = Body extends unknown ? Omit<Body, 'seen'> : never;

type SessionUpdateVariables = { id: string; seen: SeenByAuthor } & WithoutSeen<SessionBody>;

const EMPTY_ANNOUNCEMENT = {
  message: null,
  posterS3Key: null,
  posterUrl: null,
  prizeLabel: null,
  prizeIcon: DEFAULT_CONCERT_PRIZE_ICON,
} as const satisfies Partial<BandRow<'announcements'>>;

// @FollowsBlueprint query-band-read
export function useSessionsList() {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) => query.from({ session: collections.sessions }));
  return useBandRead(
    ['sessions'],
    useMemo(() => ({ sessions: orderSessionsForListing(rows, new Date()) }), [rows]),
  );
}

// @FollowsBlueprint query-band-read
export function useSession(id: string) {
  const { collections } = readBand();
  const { data: session } = useLiveQuery((query) =>
    query
      .from({ session: collections.sessions })
      .where(({ session: row }) => eq(row.id, id))
      .findOne(),
  );
  return useBandRow(
    ['sessions'],
    useMemo(() => (session === undefined ? undefined : { session }), [session]),
    { page: { collection: 'sessions', key: id } },
  );
}

// @FollowsBlueprint query-band-change
export function useCreateSession() {
  const { sessions, announcements } = readBand().collections;
  return useBandChange((variables: SessionCreateVariables) =>
    changeBand(
      'createSession',
      () => {
        sessions.insert(buildOptimisticSession(variables.id, variables));
        const isConcert = variables.kind === CONCERT_KIND;
        if (isConcert) announcements.insert({ ...EMPTY_ANNOUNCEMENT, sessionId: variables.id });
      },
      selectAskedApart(variables),
    ),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateSession() {
  const { sessions } = readBand().collections;
  return useBandChange(({ id, seen, ...patch }: SessionUpdateVariables) =>
    changeBandRow('updateSession', 'sessions', id, {
      patch,
      draw: () => {
        sessions.update(id, (session) => {
          Object.assign(session, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteSession() {
  const { sessions } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteSession', () => {
      const isListed = sessions.has(id);
      if (isListed) sessions.delete(id);
    }),
  );
}
