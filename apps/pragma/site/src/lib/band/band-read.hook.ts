import type { BandCollectionName } from '@domain/read-group.core';
import { queryOptions, useQueries } from '@tanstack/react-query';
import { bandListKey, isListRead, type KeptList } from './band-lists.core';

export interface BandRead<Rows> {
  readonly data: Rows | undefined;
  readonly isLoading: boolean;
  readonly errorUpdateCount: number;
}

// @FollowsBlueprint hook-stateless-callback
export function useBandRead<Rows>(
  names: readonly BandCollectionName[],
  rows: Rows | undefined,
  ownerId?: string,
): BandRead<Rows> {
  const lists = useQueries({
    // eslint-disable-next-line borso/no-request-fan-out-in-site -- each query is disabled and watches a list the band already reads, so no request leaves
    queries: names.map((name) =>
      queryOptions<KeptList<unknown>>({ queryKey: bandListKey(name), enabled: false }),
    ),
  });
  const missing = lists.filter(({ data }) => !isListRead(data, ownerId));
  return {
    data: missing.length === 0 ? rows : undefined,
    isLoading: missing.some(({ isFetching }) => isFetching),
    errorUpdateCount: Math.max(0, ...missing.map((list) => list.errorUpdateCount)),
  };
}
