/** @Feature shell */

import { selectNextSession } from '@domain/session-schedule.core';
import type { QueryClient } from '@tanstack/react-query';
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
import { transitionCommentsQueryOptions } from './transitions.queries';
import {
  mapSetlists,
  setlistsListQueryOptions,
  setlistsOfSessionQueryOptions,
} from './setlists.queries';
import { songKeys, songsListQueryOptions } from './songs.queries';
import { writeKeepingStaleness } from './cache-write.queries';

async function readSessionsList(queryClient: QueryClient): Promise<readonly ListedSession[]> {
  const listOptions = sessionsListQueryOptions();
  const list = await queryClient
    .query(listOptions)
    .catch(() => queryClient.getQueryData(listOptions.queryKey));
  return list?.sessions ?? [];
}

async function seedSongDetails(queryClient: QueryClient): Promise<void> {
  const listOptions = songsListQueryOptions();
  const list = await queryClient.query(listOptions).catch(() => undefined);
  const listedAt = queryClient.getQueryState(listOptions.queryKey)?.dataUpdatedAt ?? 0;
  for (const song of list?.songs ?? []) {
    const detail = queryClient.getQueryState(songKeys.byId(song.id));
    const isBehindList = isSongDetailBehindList(detail, listedAt);
    if (isBehindList) writeKeepingStaleness(queryClient, songKeys.byId(song.id), { song });
  }
}

async function loadSharedLists(queryClient: QueryClient): Promise<void> {
  await Promise.allSettled([
    queryClient.query(membersListQueryOptions()),
    queryClient.query(instrumentsListQueryOptions()),
    queryClient.query(signedInMemberQueryOptions()),
    queryClient.query(transitionCommentsQueryOptions()),
    queryClient.query(setlistsListQueryOptions()),
  ]);
}

async function loadSetlistsOfSession(queryClient: QueryClient, sessionId: string): Promise<void> {
  const setlistsOfSession = await queryClient.query(setlistsOfSessionQueryOptions(sessionId));
  const setlistIds = setlistsOfSession.setlists.map((setlist) => setlist.id);
  await Promise.allSettled([
    ...mapSetlists(setlistIds, (options) => queryClient.query(options)),
    ...mapEntriesOfSetlists(setlistIds, (options) => queryClient.query(options)),
    ...mapBreaksOfSetlists(setlistIds, (options) => queryClient.query(options)),
  ]);
}

async function loadNextSession(queryClient: QueryClient, sessionId: string): Promise<void> {
  await Promise.allSettled([
    queryClient.query(sessionQueryOptions(sessionId)),
    queryClient.query(gearChecklistQueryOptions(sessionId)),
    loadSetlistsOfSession(queryClient, sessionId),
  ]);
}

// @FollowsBlueprint query-module
export async function loadOfflineReadingWhenSignedIn(queryClient: QueryClient): Promise<void> {
  if (!hasSessionMarker() || !isSignedIn(queryClient)) return;
  const [sessions] = await Promise.all([
    readSessionsList(queryClient),
    seedSongDetails(queryClient),
    loadSharedLists(queryClient),
  ]);
  const nextSession = selectNextSession(sessions, new Date());
  if (nextSession === null) return;
  await loadNextSession(queryClient, nextSession.id);
}
