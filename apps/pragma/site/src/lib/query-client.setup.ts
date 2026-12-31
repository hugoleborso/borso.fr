import { describeBuiltAnswers, isKeptAnswerReadable } from '@borso/shared/http/api-client';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { hashKey, MutationCache, type Query, QueryCache, QueryClient } from '@tanstack/react-query';
import type {
  PersistedClient,
  PersistQueryClientProviderProps,
} from '@tanstack/react-query-persist-client';
import { isBandDataQuery } from '../components/organisms/session-gate.core';
import { bandRowsStorage } from './band/band-rows.adapter';
import { moveEarlierCopy } from './band/earlier-copy.core';
import { forgetLastSync } from './band/last-sync.adapter';
import { raiseBandAlert, startSessionBand, stopBand } from './band/band.setup';
import { limitRollback } from './rollback-limits.setup';
import { discardKeptReads, PERSISTED_CACHE_KEY } from './recovery.adapter';
import { onSessionEnded } from './api.client';
import { readMemberPresence } from './member-presence.setup';
import { authKeys, isSignedIn, type SessionProbeResult } from './queries/auth.queries';
import { signedInMemberKeys } from './queries/signed-in-member.queries';
import { selectMemberToRemember } from './queries/signed-in-member.utils';
import {
  forgetSessionMarker,
  hasSessionMarker,
  readSessionMember,
  rememberSessionMember,
} from './session-marker.adapter';
import { writeKeepingStaleness } from './queries/cache-write.queries';
import { isJustLeftUnread, isStillLeftUnread } from './queries/read-failure.core';
import { isReadAgainOnReturn, selectNetworkRetryDelay } from './queries/network-retry.core';
import { listReadPaths } from './queries/query-read-roots.core';
import {
  isQueryPersisted,
  OTHER_READS_MAX_AGE_MS,
  reopenKeptReads,
  signKeptReads,
} from './queries/persisted-query.core';

const DEFAULT_STALE_TIME_MS = 300_000;

const ENDED_SESSION: SessionProbeResult = { authenticated: false };

declare module '@tanstack/query-db-collection' {
  interface QueryCollectionMeta {
    readonly reportFailure?: (error: Error) => void;
    readonly isReadAhead?: boolean;
    readonly isPartMissing?: boolean;
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => query.meta?.reportFailure?.(error),
    onSuccess: (_data, query) => {
      if (query.state.errorUpdateCount === 0) return;
      query.setState({ ...query.state, errorUpdateCount: 0 });
    },
  }),
  mutationCache: new MutationCache({
    onError: (_error, _variables, _context, mutation, { client }) => {
      limitRollback(mutation, client);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: DEFAULT_STALE_TIME_MS,
      gcTime: OTHER_READS_MAX_AGE_MS,
      retry: 0,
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
  storage: bandRowsStorage,
  key: PERSISTED_CACHE_KEY,
});

async function takeOverEarlierCopy(): Promise<PersistedClient | undefined> {
  const earlier = deviceStorage.getItem(PERSISTED_CACHE_KEY);
  const moved = moveEarlierCopy(earlier, new Date());
  if (moved === null) {
    if (earlier !== null) raiseBandAlert({ kind: 'opened-empty', collections: [] });
    return undefined;
  }
  await bandRowsStorage.setItem(PERSISTED_CACHE_KEY, JSON.stringify(moved));
  const isOnDisk = (await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)) !== null;
  if (isOnDisk) deviceStorage.removeItem(PERSISTED_CACHE_KEY);
  return moved;
}

function describeAnswersOf(queryRoot: string) {
  return describeBuiltAnswers(listReadPaths(queryRoot));
}

async function persistSigned(client: PersistedClient): Promise<void> {
  await queryCachePersister.persistClient(signKeptReads(client, describeAnswersOf));
}

async function restoreKeptReads(): Promise<PersistedClient | undefined> {
  const kept = (await queryCachePersister.restoreClient()) ?? (await takeOverEarlierCopy());
  if (kept === undefined) return undefined;
  return reopenKeptReads(kept, {
    build: __BUILD_VERSION__,
    now: Date.now(),
    describe: describeAnswersOf,
    isReadable: ({ queryKey, state }) =>
      isKeptAnswerReadable(listReadPaths(queryKey[0]), state.data),
  });
}

function isMutationPersisted(): boolean {
  return false;
}

export const queryCachePersistOptions = {
  persister: {
    ...queryCachePersister,
    persistClient: persistSigned,
    restoreClient: restoreKeptReads,
  },
  maxAge: Number.POSITIVE_INFINITY,
  buster: __BUILD_VERSION__,
  dehydrateOptions: {
    shouldDehydrateMutation: isMutationPersisted,
    shouldDehydrateQuery: isQueryPersisted,
  },
} satisfies PersistQueryClientProviderProps['persistOptions'];

const PROFILE_QUERY_HASH = hashKey(signedInMemberKeys.profile());

queryClient.getQueryCache().subscribe((event) => {
  if (event.query.queryHash !== PROFILE_QUERY_HASH) return;
  const memberId = selectMemberToRemember(
    { type: event.type, profile: event.query.state.data },
    { hasMarker: hasSessionMarker(), memberId: readSessionMember() },
  );
  if (memberId === null) return;
  rememberSessionMember(memberId);
  startSessionBand(queryClient);
});

queryClient.getQueryCache().subscribe((event) => {
  const isUnread = isJustLeftUnread(event);
  if (!isUnread) return;
  const leftUnread = {
    type: 'active',
    predicate: (query: Query) => isStillLeftUnread(query, event.query.queryHash),
  } as const;
  void Promise.resolve().then(async () => await queryClient.refetchQueries(leftUnread));
});

function isBandDataInCache(query: Query): boolean {
  return isBandDataQuery(query.queryKey);
}

onSessionEnded(() => {
  const memberId = readSessionMember();
  if (memberId !== null) forgetLastSync(memberId);
  forgetSessionMarker();
  stopBand();
  queryClient.removeQueries({ predicate: isBandDataInCache });
  writeKeepingStaleness<SessionProbeResult>(queryClient, authKeys.session(), ENDED_SESSION);
  void discardKeptReads();
});
