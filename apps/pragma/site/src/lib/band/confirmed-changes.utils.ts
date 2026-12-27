import type { Query, QueryClient, QueryFilters, QueryKey } from '@tanstack/react-query';
import type { KeptList } from './band-lists.core';

export interface ConfirmedChanges {
  readonly count: () => number;
  readonly add: () => void;
}

// @FollowsBlueprint utils-pure-module
export function countConfirmedChanges(): ConfirmedChanges {
  let count = 0;
  return {
    count: () => count,
    add: () => {
      count += 1;
    },
  };
}

export function forgetEtag(queryClient: QueryClient, queryKey: QueryKey): void {
  const query = queryClient.getQueryCache().find<KeptList<unknown>>({ queryKey, exact: true });
  const kept = query?.state.data;
  if (kept !== undefined) query?.setState({ data: { ...kept, etag: null } });
}

export async function readFromNow(queryClient: QueryClient, lists: QueryFilters): Promise<void> {
  const isFirstRead = (query: Query): boolean =>
    query.state.data === undefined && (lists.predicate?.(query) ?? true);
  await queryClient.cancelQueries({ ...lists, predicate: isFirstRead });
  await queryClient.invalidateQueries(lists);
}

export async function readTaggedUnlessChanged<Kept extends { readonly etag: string | null }>(
  confirmed: ConfirmedChanges,
  read: () => Promise<Kept>,
): Promise<Kept> {
  const countBefore = confirmed.count();
  const kept = await read();
  const isCurrent = confirmed.count() === countBefore;
  return isCurrent ? kept : { ...kept, etag: null };
}
