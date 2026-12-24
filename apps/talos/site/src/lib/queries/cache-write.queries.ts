import { undoOwnChange } from '@borso/shared/query-cache/undo-own-change';
import type { QueryClient, QueryKey, Updater } from '@tanstack/react-query';

// @FollowsBlueprint query-write-that-can-be-undone
export function writeOptimistically<Data>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  update: Updater<Data | undefined, Data | undefined>,
): () => void {
  const before = queryClient.getQueryData(queryKey);
  queryClient.setQueryData<Data>(queryKey, update);
  const written = queryClient.getQueryData(queryKey);
  return () => {
    queryClient.setQueryData(queryKey, (now: unknown) => undoOwnChange(before, written, now));
  };
}
