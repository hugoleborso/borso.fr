import type { BandCollectionName } from '@domain/read-group.core';
import { queryOptions, useQueries, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api.client';
import { bandListKey, isListRead, isPartMissing, type KeptList } from './band-lists.core';

const NOT_FOUND_STATUS = 404;
const ROW_GONE = new ApiError(NOT_FOUND_STATUS, 'the row is not in its list', null);

export interface BandRead<Rows> {
  readonly data: Rows | undefined;
  readonly isLoading: boolean;
  readonly errorUpdateCount: number;
  readonly error: Error | null;
}

// @FollowsBlueprint hook-stateless-callback
export function useBandRead<Rows>(
  names: readonly BandCollectionName[],
  rows: Rows | undefined,
  owners?: string | readonly string[],
): BandRead<Rows> {
  const queryClient = useQueryClient();
  const lists = useQueries({
    // eslint-disable-next-line borso/no-request-fan-out-in-site -- each query is disabled and watches a list the band already reads, so no request leaves
    queries: names.map((name) => {
      const queryKey = bandListKey(name);
      const kept = queryClient.getQueryData<KeptList<unknown>>(queryKey);
      const { meta } = queryClient.getQueryDefaults(queryKey);
      return queryOptions<KeptList<unknown>>({
        queryKey,
        enabled: false,
        meta: { ...meta, isPartMissing: isPartMissing(kept, owners) },
      });
    }),
  });
  const missing = lists.filter(({ data }) => !isListRead(data, owners));
  return {
    data: missing.length === 0 ? rows : undefined,
    isLoading: missing.some(({ isFetching }) => isFetching),
    errorUpdateCount: Math.max(0, ...missing.map((list) => list.errorUpdateCount)),
    error: missing.find(({ error }) => error !== null)?.error ?? null,
  };
}

// @FollowsBlueprint hook-stateless-callback
export function useBandRow<Row>(
  names: readonly BandCollectionName[],
  row: Row | undefined,
  ownerId?: string,
): BandRead<Row> {
  const { data, ...read } = useBandRead(names, { row }, ownerId);
  const isGone = data !== undefined && data.row === undefined;
  return { ...read, data: data?.row, error: isGone ? ROW_GONE : read.error };
}
