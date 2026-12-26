/** @Feature setlists */

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import {
  appendSetlistToCache,
  applySessionLinkInCache,
  type MinimalSetlistSummary,
  removeSetlistFromCache,
  renameSetlistInCache,
  type SetlistsCache,
} from './setlists.utils';
import { writeEachKeepingStaleness, writeKeepingStaleness } from './cache-write.queries';
import type { Identified } from './repeated-creation.core';

const SETLISTS_WRITE_SCOPE = { id: 'setlists-writes' } as const;

export const setlistKeys = {
  all: ['setlists'] as const,
  list: () => [...setlistKeys.all, 'list'] as const,
  bySession: () => [...setlistKeys.all, 'bySession'] as const,
  bySessionId: (sessionId: string) => [...setlistKeys.bySession(), sessionId] as const,
  detail: (setlistId: string) => [...setlistKeys.all, 'detail', setlistId] as const,
  entriesOf: (setlistId: string) => [...setlistKeys.all, 'entries', setlistId] as const,
  breaksOf: (setlistId: string) => [...setlistKeys.all, 'breaks', setlistId] as const,
  creation: () => [...setlistKeys.all, 'creation'] as const,
};

export type SetlistSummary = MinimalSetlistSummary;

const MISSING_STATUS = 404;

async function fetchSetlists() {
  const response = await api.api.setlists.$get();
  if (!response.ok) throw new ApiError(response.status, `setlists ${response.status}`, null);
  return response.json();
}

async function fetchSetlistsOfSession(sessionId: string) {
  const response = await api.api.setlists['by-session'][':sessionId'].$get({
    param: { sessionId },
  });
  if (!response.ok) throw new ApiError(response.status, `setlists ${response.status}`, null);
  return response.json();
}

export function setlistsListQueryOptions() {
  return queryOptions({ queryKey: setlistKeys.list(), queryFn: fetchSetlists });
}

export function useSetlistsList() {
  return useQuery(setlistsListQueryOptions());
}

export function setlistsOfSessionQueryOptions(sessionId: string) {
  return queryOptions({
    queryKey: setlistKeys.bySessionId(sessionId),
    queryFn: () => fetchSetlistsOfSession(sessionId),
  });
}

export function useSetlistsBySession(sessionId: string, isEnabled = true) {
  return useQuery({ ...setlistsOfSessionQueryOptions(sessionId), enabled: isEnabled });
}

async function fetchSetlist(setlistId: string) {
  const response = await api.api.setlists[':id'].$get({ param: { id: setlistId } });
  if (!response.ok) throw new ApiError(response.status, `setlist ${response.status}`, null);
  return response.json();
}

export function setlistQueryOptions(setlistId: string) {
  return queryOptions({
    queryKey: setlistKeys.detail(setlistId),
    queryFn: () => fetchSetlist(setlistId),
  });
}

export function mapSetlists<Mapped>(
  setlistIds: readonly string[],
  mapQuery: (options: ReturnType<typeof setlistQueryOptions>) => Mapped,
): Mapped[] {
  // eslint-disable-next-line borso/no-request-fan-out-in-site -- one read per setlist of one session; production holds at most 1 per session (measured)
  return setlistIds.map((setlistId) => mapQuery(setlistQueryOptions(setlistId)));
}

export function useSetlist(setlistId: string, isEnabled = true) {
  return useQuery({ ...setlistQueryOptions(setlistId), enabled: isEnabled });
}

type QueryClient = ReturnType<typeof useQueryClient>;
type SummaryTransform = (cache: SetlistsCache) => SetlistsCache;

export function updateListCache(queryClient: QueryClient, transform: SummaryTransform): void {
  writeKeepingStaleness<SetlistsCache>(queryClient, setlistKeys.list(), (cache) =>
    cache === undefined ? cache : transform(cache),
  );
}

export function updateEverySessionCache(
  queryClient: QueryClient,
  transform: SummaryTransform,
): void {
  writeEachKeepingStaleness<SetlistsCache>(queryClient, setlistKeys.bySession(), (cache) =>
    cache === undefined ? cache : transform(cache),
  );
}

export function updateSessionCache(
  queryClient: QueryClient,
  sessionId: string,
  transform: SummaryTransform,
): void {
  writeKeepingStaleness<SetlistsCache>(queryClient, setlistKeys.bySessionId(sessionId), (cache) =>
    cache === undefined ? cache : transform(cache),
  );
}

interface SummaryCaches {
  readonly list: SetlistsCache | undefined;
  readonly bySession: readonly (readonly [readonly unknown[], SetlistsCache | undefined])[];
}

async function snapshotSummaryCaches(queryClient: QueryClient): Promise<SummaryCaches> {
  await queryClient.cancelQueries({ queryKey: setlistKeys.list() });
  await queryClient.cancelQueries({ queryKey: setlistKeys.bySession() });
  return {
    list: queryClient.getQueryData<SetlistsCache>(setlistKeys.list()),
    bySession: queryClient.getQueriesData<SetlistsCache>({ queryKey: setlistKeys.bySession() }),
  };
}

function restoreSummaryCaches(queryClient: QueryClient, snapshot: SummaryCaches): void {
  writeKeepingStaleness(queryClient, setlistKeys.list(), snapshot.list);
  for (const [key, cache] of snapshot.bySession) writeKeepingStaleness(queryClient, key, cache);
}

interface NewSetlist {
  readonly name: string;
  readonly sessionId: string | null;
}

export function showNewSetlist(
  queryClient: QueryClient,
  setlistId: string,
  { name, sessionId }: NewSetlist,
): void {
  const created: SetlistSummary = {
    id: setlistId,
    name,
    status: 'locked',
    songCount: 0,
    songIds: [],
    sessionIds: sessionId === null ? [] : [sessionId],
  };
  writeKeepingStaleness(queryClient, setlistKeys.detail(setlistId), {
    setlist: {
      id: setlistId,
      name,
      kind: null,
      status: null,
      targetSongCount: null,
      spotifyPlaylist: null,
    },
  });
  writeKeepingStaleness(queryClient, setlistKeys.entriesOf(setlistId), { entries: [] });
  writeKeepingStaleness(queryClient, setlistKeys.breaksOf(setlistId), { breaks: [] });
  updateListCache(queryClient, (cache) => appendSetlistToCache(cache, created));
  if (sessionId !== null) {
    updateSessionCache(queryClient, sessionId, (cache) => appendSetlistToCache(cache, created));
  }
}

// @FollowsBlueprint query-optimistic-insert
export function useCreateSetlist() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: SETLISTS_WRITE_SCOPE,
    mutationKey: setlistKeys.creation(),
    mutationFn: async (variables: Identified<NewSetlist>) => {
      const response = await api.api.setlists.$post({ json: variables });
      if (response.status === MISSING_STATUS || !isResponseSuccessful(response))
        throw new ApiError(response.status, `create ${response.status}`, null);
      return await response.json();
    },
    onMutate: async (variables) => {
      const previous = await snapshotSummaryCaches(queryClient);
      showNewSetlist(queryClient, variables.id, variables);
      return { previous };
    },
    onSuccess: (data) => {
      writeKeepingStaleness(queryClient, setlistKeys.detail(data.setlist.id), data);
    },
    onError: (_error, variables, context) => {
      const setlistId = variables.id;
      for (const queryKey of [
        setlistKeys.detail(setlistId),
        setlistKeys.entriesOf(setlistId),
        setlistKeys.breaksOf(setlistId),
      ]) {
        queryClient.removeQueries({ queryKey });
      }
      if (context !== undefined) restoreSummaryCaches(queryClient, context.previous);
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useRenameSetlist() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: SETLISTS_WRITE_SCOPE,
    mutationFn: async (variables: { setlistId: string; name: string }) => {
      const response = await api.api.setlists[':id'].$put({
        param: { id: variables.setlistId },
        json: { name: variables.name },
      });
      if (response.status === MISSING_STATUS || !response.ok)
        throw new ApiError(response.status, `rename ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const previous = await snapshotSummaryCaches(queryClient);
      const rename: SummaryTransform = (cache) =>
        renameSetlistInCache(cache, variables.setlistId, variables.name);
      updateListCache(queryClient, rename);
      updateEverySessionCache(queryClient, rename);
      return { previous };
    },
    onSuccess: (data, variables) => {
      writeKeepingStaleness(queryClient, setlistKeys.detail(variables.setlistId), data);
    },
    onError: (_error, _variables, context) => {
      if (context !== undefined) restoreSummaryCaches(queryClient, context.previous);
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteSetlist() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: SETLISTS_WRITE_SCOPE,
    mutationFn: async (variables: { setlistId: string }) => {
      const response = await api.api.setlists[':id'].$delete({
        param: { id: variables.setlistId },
      });
      if (!response.ok) throw new ApiError(response.status, `delete ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const previous = await snapshotSummaryCaches(queryClient);
      const remove: SummaryTransform = (cache) =>
        removeSetlistFromCache(cache, variables.setlistId);
      updateListCache(queryClient, remove);
      updateEverySessionCache(queryClient, remove);
      queryClient.removeQueries({ queryKey: setlistKeys.detail(variables.setlistId) });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context !== undefined) restoreSummaryCaches(queryClient, context.previous);
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useLinkSetlistToSession() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: SETLISTS_WRITE_SCOPE,
    mutationFn: async (variables: { setlist: SetlistSummary; sessionId: string }) => {
      const response = await api.api.setlists[':id'].sessions.$post({
        param: { id: variables.setlist.id },
        json: { sessionId: variables.sessionId },
      });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `link ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const previous = await snapshotSummaryCaches(queryClient);
      updateSessionCache(queryClient, variables.sessionId, (cache) =>
        appendSetlistToCache(cache, variables.setlist),
      );
      updateListCache(queryClient, (cache) =>
        applySessionLinkInCache(cache, variables.setlist.id, variables.sessionId, true),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context !== undefined) restoreSummaryCaches(queryClient, context.previous);
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useUnlinkSetlistFromSession() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: SETLISTS_WRITE_SCOPE,
    mutationFn: async (variables: { setlistId: string; sessionId: string }) => {
      const response = await api.api.setlists[':id'].sessions[':sessionId'].$delete({
        param: { id: variables.setlistId, sessionId: variables.sessionId },
      });
      if (!response.ok) throw new ApiError(response.status, `unlink ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const previous = await snapshotSummaryCaches(queryClient);
      updateSessionCache(queryClient, variables.sessionId, (cache) =>
        removeSetlistFromCache(cache, variables.setlistId),
      );
      updateListCache(queryClient, (cache) =>
        applySessionLinkInCache(cache, variables.setlistId, variables.sessionId, false),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context !== undefined) restoreSummaryCaches(queryClient, context.previous);
    },
  });
}
