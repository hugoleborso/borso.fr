/** @Feature shell */

import { selectNextSession } from '@domain/session-schedule.core';
import { type QueryObserverOptions, useQueries } from '@tanstack/react-query';
import { hasSessionMarker } from '../session-marker.adapter';
import { useSessionProbe } from './auth.queries';
import { gearChecklistQueryOptions } from './gear-items.queries';
import { instrumentsListQueryOptions } from './instruments.queries';
import { signedInMemberQueryOptions } from './me.queries';
import { membersListQueryOptions } from './members.queries';
import {
  type ListedSession,
  sessionQueryOptions,
  sessionsListQueryOptions,
} from './sessions.queries';
import { mapBreaksOfSetlists } from './setlist-breaks.queries';
import { mapEntriesOfSetlists } from './setlist-entries.queries';
import { listWhen } from './offline-reading.utils';
import {
  mapSetlists,
  setlistsListQueryOptions,
  setlistsOfSessionQueryOptions,
} from './setlists.queries';
import { songsListQueryOptions } from './songs.queries';
import { spotifyConnectionQueryOptions } from './spotify.queries';
import { tasksListQueryOptions } from './tasks.queries';
import { transitionCommentsQueryOptions } from './transitions.queries';

const READ_AHEAD = {
  refetchOnMount: 'always',
  meta: { isReadAhead: true },
} as const satisfies Pick<QueryObserverOptions, 'refetchOnMount' | 'meta'>;

const SHARED_LISTS = [
  { ...songsListQueryOptions(), ...READ_AHEAD },
  { ...membersListQueryOptions(), ...READ_AHEAD },
  { ...instrumentsListQueryOptions(), ...READ_AHEAD },
  { ...signedInMemberQueryOptions(), ...READ_AHEAD },
  { ...transitionCommentsQueryOptions(), ...READ_AHEAD },
  { ...setlistsListQueryOptions(), ...READ_AHEAD },
  { ...tasksListQueryOptions(), ...READ_AHEAD },
  { ...spotifyConnectionQueryOptions(), ...READ_AHEAD },
];

function findNextSessionId(sessions: readonly ListedSession[]): string | null {
  return selectNextSession(sessions, new Date())?.id ?? null;
}

// @FollowsBlueprint query-module
export function useOfflineReading(): void {
  const probe = useSessionProbe(false);
  const isMember = hasSessionMarker() && probe.data?.authenticated === true;
  useQueries({ queries: listWhen(isMember, SHARED_LISTS) });
  const [sessions] = useQueries({
    queries: listWhen(isMember, [{ ...sessionsListQueryOptions(), ...READ_AHEAD }]),
  });
  const nextSessionId = findNextSessionId(sessions?.data?.sessions ?? []);
  const hasSession = nextSessionId !== null;
  const sessionId = nextSessionId ?? '';
  useQueries({
    queries: listWhen(hasSession, [{ ...sessionQueryOptions(sessionId), ...READ_AHEAD }]),
  });
  useQueries({
    queries: listWhen(hasSession, [{ ...gearChecklistQueryOptions(sessionId), ...READ_AHEAD }]),
  });
  const [setlists] = useQueries({
    queries: listWhen(hasSession, [{ ...setlistsOfSessionQueryOptions(sessionId), ...READ_AHEAD }]),
  });
  const setlistIds = (setlists?.data?.setlists ?? []).map((setlist) => setlist.id);
  useQueries({ queries: mapSetlists(setlistIds, (options) => ({ ...options, ...READ_AHEAD })) });
  useQueries({
    queries: mapEntriesOfSetlists(setlistIds, (options) => ({ ...options, ...READ_AHEAD })),
  });
  useQueries({
    queries: mapBreaksOfSetlists(setlistIds, (options) => ({ ...options, ...READ_AHEAD })),
  });
}
