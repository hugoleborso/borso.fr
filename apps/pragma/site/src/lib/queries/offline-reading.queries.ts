/** @Feature shell */

import { selectNextSession } from '@domain/session-schedule.core';
import type { QueryClient } from '@tanstack/react-query';
import { NetworkDropError } from '../read-batch.core';
import { hasSessionMarker } from '../session-marker.adapter';
import { isSignedIn } from './auth.queries';
import {
  type ListedSession,
  sessionQueryOptions,
  sessionsListQueryOptions,
} from './sessions.queries';
import { mapEntriesOfSetlists } from './setlist-entries.queries';
import { gearChecklistQueryOptions } from './gear-items.queries';
import { instrumentsListQueryOptions } from './instruments.queries';
import { signedInMemberQueryOptions } from './me.queries';
import { membersListQueryOptions } from './members.queries';
import { isSongDetailBehindList } from './offline-reading.utils';
import { mapBreaksOfSetlists } from './setlist-breaks.queries';
import { tasksListQueryOptions } from './tasks.queries';
import { transitionCommentsQueryOptions } from './transitions.queries';
import {
  mapSetlists,
  setlistsListQueryOptions,
  setlistsOfSessionQueryOptions,
} from './setlists.queries';
import { songKeys, songsListQueryOptions } from './songs.queries';
import { writeKeepingStaleness } from './cache-write.queries';

interface Preload {
  readonly queryClient: QueryClient;
  readonly staleTime: number;
  readonly cuts: NetworkDropError[];
}

async function attempt<Data>(
  { cuts }: Preload,
  read: () => Promise<Data>,
): Promise<Data | undefined> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof NetworkDropError) cuts.push(error);
    return undefined;
  }
}

async function readSessionsList(preload: Preload): Promise<readonly ListedSession[]> {
  const { queryClient, staleTime } = preload;
  const options = sessionsListQueryOptions();
  await attempt(preload, () => queryClient.query({ ...options, staleTime }));
  return queryClient.getQueryData(options.queryKey)?.sessions ?? [];
}

async function seedSongDetails(preload: Preload): Promise<void> {
  const { queryClient, staleTime } = preload;
  const options = songsListQueryOptions();
  const list = await attempt(preload, () => queryClient.query({ ...options, staleTime }));
  const listedAt = queryClient.getQueryState(options.queryKey)?.dataUpdatedAt ?? 0;
  for (const song of list?.songs ?? []) {
    const detail = queryClient.getQueryState(songKeys.byId(song.id));
    const isBehindList = isSongDetailBehindList(detail, listedAt);
    if (isBehindList) writeKeepingStaleness(queryClient, songKeys.byId(song.id), { song });
  }
}

async function loadSharedLists(preload: Preload): Promise<void> {
  const { queryClient, staleTime } = preload;
  await Promise.all([
    attempt(preload, () => queryClient.query({ ...membersListQueryOptions(), staleTime })),
    attempt(preload, () => queryClient.query({ ...instrumentsListQueryOptions(), staleTime })),
    attempt(preload, () => queryClient.query({ ...signedInMemberQueryOptions(), staleTime })),
    attempt(preload, () => queryClient.query({ ...transitionCommentsQueryOptions(), staleTime })),
    attempt(preload, () => queryClient.query({ ...setlistsListQueryOptions(), staleTime })),
    attempt(preload, () => queryClient.query({ ...tasksListQueryOptions(), staleTime })),
  ]);
}

async function loadSetlistsOfSession(preload: Preload, sessionId: string): Promise<void> {
  const { queryClient, staleTime } = preload;
  const options = setlistsOfSessionQueryOptions(sessionId);
  await attempt(preload, () => queryClient.query({ ...options, staleTime }));
  const setlists = queryClient.getQueryData(options.queryKey)?.setlists ?? [];
  const setlistIds = setlists.map((setlist) => setlist.id);
  await Promise.all([
    ...mapSetlists(setlistIds, (setlist) =>
      attempt(preload, () => queryClient.query({ ...setlist, staleTime })),
    ),
    ...mapEntriesOfSetlists(setlistIds, (entries) =>
      attempt(preload, () => queryClient.query({ ...entries, staleTime })),
    ),
    ...mapBreaksOfSetlists(setlistIds, (breaks) =>
      attempt(preload, () => queryClient.query({ ...breaks, staleTime })),
    ),
  ]);
}

async function loadNextSession(preload: Preload, sessionId: string): Promise<void> {
  const { queryClient, staleTime } = preload;
  await Promise.all([
    attempt(preload, () => queryClient.query({ ...sessionQueryOptions(sessionId), staleTime })),
    attempt(preload, () =>
      queryClient.query({ ...gearChecklistQueryOptions(sessionId), staleTime }),
    ),
    loadSetlistsOfSession(preload, sessionId),
  ]);
}

export type OfflineReadingOutcome = 'done' | 'cut';

// @FollowsBlueprint query-module
export async function loadOfflineReadingWhenSignedIn(
  queryClient: QueryClient,
  staleTime: number,
): Promise<OfflineReadingOutcome> {
  if (!hasSessionMarker() || !isSignedIn(queryClient)) return 'done';
  const preload: Preload = { queryClient, staleTime, cuts: [] };
  const [sessions] = await Promise.all([
    readSessionsList(preload),
    seedSongDetails(preload),
    loadSharedLists(preload),
  ]);
  const nextSession = selectNextSession(sessions, new Date());
  if (nextSession !== null) await loadNextSession(preload, nextSession.id);
  return preload.cuts.length === 0 ? 'done' : 'cut';
}
