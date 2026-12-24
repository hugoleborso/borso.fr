/** @Feature live-invalidation */

import type { WrittenApiRoot } from '@domain/stale-scope.core';
import {
  writeKeepingStaleness,
  writeOptimistically,
} from '@borso/shared/query-cache/optimistic-write';
import type { QueryClient, QueryKey, Updater } from '@tanstack/react-query';
import { selectQueryRootsDerivedFrom } from './query-read-roots.core';

export { writeKeepingStaleness, writeOptimistically };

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

/**
 * @Blueprint query-refetch-after-refusal
 * @BlueprintName Refetch That Waits For The Pending Writes
 * @BlueprintUsage Use in `onError` when the refusal shows the cache is out of date, such as a row another member deleted.
 * @BlueprintDescription A read answered while another write waits holds none of that write, and would take its prediction off the screen. This one starts once no mutation under the key is pending. The refused mutation still counts as pending in `onError`, so its own end is what starts the read when it is alone.
 */
export function refetchOnceWritesSettle(
  queryClient: QueryClient,
  mutationKey: QueryKey,
  queryKey: QueryKey,
): void {
  const unsubscribe = queryClient.getMutationCache().subscribe(() => {
    if (queryClient.isMutating({ mutationKey }) > 0) return;
    unsubscribe();
    void queryClient.invalidateQueries({ queryKey });
  });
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
