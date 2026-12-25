import type { QueryClient, QueryKey } from '@tanstack/react-query';

type CacheSnapshot = readonly (readonly [QueryKey, unknown])[];

// @FollowsBlueprint query-module
export async function writeOverSnapshot(
  queryClient: QueryClient,
  queryKeys: readonly QueryKey[],
  write: () => void,
): Promise<CacheSnapshot> {
  await Promise.all(queryKeys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
  const snapshot = queryKeys.map(
    (queryKey) => [queryKey, queryClient.getQueryData(queryKey)] as const,
  );
  write();
  return snapshot;
}

export function restoreCaches(queryClient: QueryClient, snapshot: CacheSnapshot = []): void {
  for (const [queryKey, data] of snapshot) queryClient.setQueryData(queryKey, data);
}
