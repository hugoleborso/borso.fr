import type { BandCollectionName } from '@domain/read-group.core';
import { queryOptions, useQueries, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api.client';
import { useIsOnline } from '../online-status.hook';
import { isBandListReadSinceReturn, isBandRowLacking } from './band.setup';
import type { NamedRow } from './changed-things.setup';
import { bandListKey, isListRead, isPartMissing, type KeptList } from './band-lists.core';

const NOT_FOUND_STATUS = 404;
const ROW_GONE = new ApiError(NOT_FOUND_STATUS, 'the row is not in its list', null);

export interface BandRead<Rows> {
  readonly data: Rows | undefined;
  readonly isLoading: boolean;
  readonly errorUpdateCount: number;
  readonly error: Error | null;
}

type Owners = string | readonly string[] | undefined;

function useBandLists(
  names: readonly BandCollectionName[],
  owners: Owners,
  isRowLacking: boolean,
): readonly BandRead<KeptList<unknown>>[] {
  const queryClient = useQueryClient();
  return useQueries({
    // eslint-disable-next-line borso/no-request-fan-out-in-site -- each query is disabled and watches a list the band already reads, so no request leaves
    queries: names.map((name) => {
      const queryKey = bandListKey(name);
      const kept = queryClient.getQueryData<KeptList<unknown>>(queryKey);
      const { meta } = queryClient.getQueryDefaults(queryKey);
      return queryOptions<KeptList<unknown>>({
        queryKey,
        enabled: false,
        meta: { ...meta, isPartMissing: isRowLacking || isPartMissing(kept, owners) },
      });
    }),
  }).map(({ data, isFetching, errorUpdateCount, error }) => ({
    data,
    isLoading: isFetching,
    errorUpdateCount,
    error,
  }));
}

function joinBandLists<Rows>(
  lists: readonly BandRead<KeptList<unknown>>[],
  rows: Rows | undefined,
  owners: Owners,
): BandRead<Rows> {
  const missing = lists.filter(({ data }) => !isListRead(data, owners));
  return {
    data: missing.length === 0 ? rows : undefined,
    isLoading: missing.some(({ isLoading }) => isLoading),
    errorUpdateCount: Math.max(0, ...missing.map((list) => list.errorUpdateCount)),
    error: missing.find(({ error }) => error !== null)?.error ?? null,
  };
}

// @FollowsBlueprint hook-stateless-callback
export function useBandRead<Rows>(
  names: readonly BandCollectionName[],
  rows: Rows | undefined,
  owners?: string | readonly string[],
): BandRead<Rows> {
  return joinBandLists(useBandLists(names, owners, false), rows, owners);
}

export interface RowIdentity {
  readonly page?: NamedRow;
  readonly ownerId?: string;
}

// @FollowsBlueprint hook-stateless-callback
export function useBandRow<Row>(
  names: readonly BandCollectionName[],
  row: Row | undefined,
  { page, ownerId }: RowIdentity = {},
): BandRead<Row> {
  const isOnline = useIsOnline();
  const isLacking = page !== undefined && page.key !== '' && isBandRowLacking(page);
  const lists = useBandLists(names, ownerId, isLacking);
  const { data, ...read } = joinBandLists(lists, { row }, ownerId);
  const isAnswered = isOnline && lists.every(({ error }) => error === null);
  const isReadAgain = names.every(isBandListReadSinceReturn);
  const isMissing = data !== undefined && row === undefined;
  const isGone = isMissing && (!isLacking || (isAnswered && isReadAgain));
  const isAwaited = isMissing && isLacking && isAnswered && !isReadAgain;
  return {
    ...read,
    data: data?.row,
    isLoading: read.isLoading || isAwaited,
    error: isGone ? ROW_GONE : read.error,
  };
}
