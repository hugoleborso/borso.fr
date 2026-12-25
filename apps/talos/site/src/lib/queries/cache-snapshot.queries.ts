import type { QueryClient, QueryKey } from '@tanstack/react-query';

type CacheSnapshot = readonly (readonly [QueryKey, unknown])[];

// @FollowsBlueprint query-module
export async function snapshotCaches(
  queryClient: QueryClient,
  queryKeys: readonly QueryKey[],
): Promise<CacheSnapshot> {
  await Promise.all(queryKeys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
  return queryKeys.map((queryKey) => [queryKey, queryClient.getQueryData(queryKey)]);
}

export function restoreCaches(queryClient: QueryClient, snapshot: CacheSnapshot = []): void {
  for (const [queryKey, data] of snapshot) queryClient.setQueryData(queryKey, data);
}
