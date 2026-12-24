/** @DependsOnExternal browser-local-storage */

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { hashKey, type Query } from '@tanstack/react-query';
import type { PersistQueryClientProviderProps } from '@tanstack/react-query-persist-client';
import { isBandDataQuery } from '../components/organisms/session-gate.core';
import { onSessionEnded } from './api.client';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { authKeys, type SessionProbeResult } from './queries/auth.queries';
import { loadOfflineReadingWhenSignedIn } from './queries/offline-reading.queries';
import { isSignInUpdate } from './queries/offline-reading.utils';
import { CACHE_LIFETIME_MS, createQueryClient } from './screen-runtime.setup';
import { forgetSessionMarker } from './session-marker.adapter';
import { writeKeepingStaleness } from './queries/cache-write.queries';
import { isQueryPersisted } from './queries/persisted-query.core';

const PERSISTED_CACHE_KEY = 'pragma.query-cache';

const ENDED_SESSION: SessionProbeResult = { authenticated: false };

export const queryClient = createQueryClient();

const queryCachePersister = createAsyncStoragePersister({
  storage: deviceStorage,
  key: PERSISTED_CACHE_KEY,
});

function isMutationPersisted(): boolean {
  return false;
}

export const queryCachePersistOptions = {
  persister: queryCachePersister,
  maxAge: CACHE_LIFETIME_MS,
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

function isBandDataInCache(query: Query): boolean {
  return isBandDataQuery(query.queryKey);
}

onSessionEnded(() => {
  forgetSessionMarker();
  queryClient.removeQueries({ predicate: isBandDataInCache });
  writeKeepingStaleness<SessionProbeResult>(queryClient, authKeys.session(), ENDED_SESSION);
  void queryCachePersister.removeClient();
});
