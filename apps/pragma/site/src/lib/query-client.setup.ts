/** @DependsOnExternal browser-local-storage */

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { hashKey, type Query, QueryCache, QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientProviderProps } from '@tanstack/react-query-persist-client';
import { isBandDataQuery } from '../components/organisms/session-gate.core';
import { onSessionEnded, outbox } from './api.client';
import { readWrittenRoot, selectInvalidationFilters } from './live-invalidation.core';
import { readMemberPresence } from './member-presence.setup';
import { noticedFailures } from './change-failure.setup';
import { limitRollback } from './rollback-limits.setup';
import { MutationCacheInFiringOrder } from './mutation-order.setup';
import { waitForKeptChanges } from './outbox-reads.setup';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { authKeys, isSignedIn, type SessionProbeResult } from './queries/auth.queries';
import { meKeys } from './queries/me.queries';
import { loadOfflineReadingWhenSignedIn } from './queries/offline-reading.queries';
import { isSignInUpdate, selectProfileMemberId } from './queries/offline-reading.utils';
import {
  forgetSessionMarker,
  hasSessionMarker,
  readSessionMember,
  rememberSessionMember,
} from './session-marker.adapter';
import { writeKeepingStaleness } from './queries/cache-write.queries';
import { isReadAgainOnReturn, selectNetworkRetryDelay } from './queries/network-retry.core';
import { isQueryPersisted } from './queries/persisted-query.core';

const DEFAULT_STALE_TIME_MS = 300_000;
const PERSISTED_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const PERSISTED_CACHE_KEY = 'pragma.query-cache';

const ENDED_SESSION: SessionProbeResult = { authenticated: false };

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { readonly reportFailure?: (error: Error) => void };
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => query.meta?.reportFailure?.(error),
  }),
  mutationCache: new MutationCacheInFiringOrder({
    onMutate: (_variables, mutation) => {
      noticedFailures.noteStart(mutation);
    },
    onError: (error, _variables, _context, mutation, { client }) => {
      noticedFailures.noteFailure(mutation, error);
      limitRollback(mutation, client);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: DEFAULT_STALE_TIME_MS,
      gcTime: PERSISTED_CACHE_MAX_AGE_MS,
      retry: 0,
      persister: waitForKeptChanges,
      refetchInterval: (query) => selectNetworkRetryDelay(query, readMemberPresence().isPresent()),
    },
    mutations: { retry: 0, networkMode: 'always' },
  },
});

export function readAgainWhenMemberReturns(): void {
  const presence = readMemberPresence();
  presence.onChange(() => {
    const isBack = presence.isPresent();
    if (!isBack) return;
    const isKeptLive = isSignedIn(queryClient);
    void queryClient.refetchQueries(
      { type: 'active', predicate: (query) => isReadAgainOnReturn(query, isKeptLive) },
      { cancelRefetch: false },
    );
  });
}

const queryCachePersister = createAsyncStoragePersister({
  storage: deviceStorage,
  key: PERSISTED_CACHE_KEY,
});

function isMutationPersisted(): boolean {
  return false;
}

export const queryCachePersistOptions = {
  persister: queryCachePersister,
  maxAge: PERSISTED_CACHE_MAX_AGE_MS,
  buster: __BUILD_VERSION__,
  dehydrateOptions: {
    shouldDehydrateMutation: isMutationPersisted,
    shouldDehydrateQuery: isQueryPersisted,
  },
} satisfies PersistQueryClientProviderProps['persistOptions'];

export function startOfflineReading(): void {
  void loadOfflineReadingWhenSignedIn(queryClient);
}

const SESSION_QUERY_HASH = hashKey(authKeys.session());

queryClient.getQueryCache().subscribe((event) => {
  const isSignIn = isSignInUpdate(
    {
      eventType: event.type,
      actionType: event.type === 'updated' ? event.action.type : undefined,
      queryHash: event.query.queryHash,
      data: event.query.state.data,
    },
    SESSION_QUERY_HASH,
  );
  if (isSignIn) startOfflineReading();
});

const PROFILE_QUERY_HASH = hashKey(meKeys.profile());

queryClient.getQueryCache().subscribe((event) => {
  if (event.type !== 'added' && event.type !== 'updated') return;
  if (event.query.queryHash !== PROFILE_QUERY_HASH) return;
  const memberId = selectProfileMemberId(event.query.state.data);
  const isNews = memberId !== null && hasSessionMarker() && readSessionMember() !== memberId;
  if (!isNews) return;
  rememberSessionMember(memberId);
  outbox.resume();
});

outbox.onRootOutdated((root) => {
  for (const filter of selectInvalidationFilters([readWrittenRoot(root)])) {
    void queryClient.invalidateQueries(filter);
  }
});

function isBandDataInCache(query: Query): boolean {
  return isBandDataQuery(query.queryKey);
}

onSessionEnded(() => {
  forgetSessionMarker();
  queryClient.removeQueries({ predicate: isBandDataInCache });
  writeKeepingStaleness<SessionProbeResult>(queryClient, authKeys.session(), ENDED_SESSION);
  void queryCachePersister.removeClient();
});
