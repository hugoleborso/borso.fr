/** @Feature live-invalidation */

import type { WrittenApiRoot } from '@domain/stale-scope.core';
import {
  refetchOnceWritesSettle,
  writeKeepingStaleness,
  writeOptimistically,
} from '@borso/shared/query-cache/optimistic-write';
import type { QueryClient, QueryKey, Updater } from '@tanstack/react-query';
import { selectQueryRootsDerivedFrom } from './query-read-roots.core';

export { refetchOnceWritesSettle, writeKeepingStaleness, writeOptimistically };

export function writeEachOptimistically<Data>(
  queryClient: QueryClient,
  queryKeyPrefix: QueryKey,
  update: Updater<Data | undefined, Data | undefined>,
): () => void {
  const undos = queryClient
    .getQueryCache()
    .findAll({ queryKey: queryKeyPrefix })
    .map((query) => writeOptimistically<Data>(queryClient, query.queryKey, update));
  return () => {
    for (const undo of undos) undo();
  };
}

export function writeEachKeepingStaleness<Data>(
  queryClient: QueryClient,
  queryKeyPrefix: QueryKey,
  update: Updater<Data | undefined, Data | undefined>,
): void {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: queryKeyPrefix })) {
    writeKeepingStaleness<Data>(queryClient, query.queryKey, update);
  }
}

export function refreshReadsDerivedFrom(
  queryClient: QueryClient,
  written: WrittenApiRoot,
  ownQueryRoot: string,
): void {
  for (const queryRoot of selectQueryRootsDerivedFrom(written, ownQueryRoot)) {
    void queryClient.invalidateQueries({ queryKey: [queryRoot] });
  }
}
