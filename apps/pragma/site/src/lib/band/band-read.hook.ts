import type { BandCollectionName } from '@domain/read-group.core';
import { queryOptions, useQueries, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api.client';
import { useIsOnline } from '../online-status.hook';
import { isBandListReadSinceReturn, isBandRowLacking } from './band.setup';
import type { NamedRow } from './changed-things.setup';
import { bandListKey, type KeptList } from './band-lists.core';
import {
  type BandRead,
  describeRowRead,
  isListIncomplete,
  joinBandLists,
  type ListRead,
  type Owners,
  selectRowOfPage,
} from './band-read.core';

export type { BandRead } from './band-read.core';

const NOT_FOUND_STATUS = 404;
const ROW_GONE = new ApiError(NOT_FOUND_STATUS, 'the row is not in its list', null);

function useBandLists(
  names: readonly BandCollectionName[],
  owners: Owners,
  isRowLacking: boolean,
): readonly ListRead[] {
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
        meta: { ...meta, isPartMissing: isListIncomplete({ kept, owners, isRowLacking }) },
      });
    }),
  }).map(({ data, isFetching, errorUpdateCount, error }) => ({
    data,
    isLoading: isFetching,
    errorUpdateCount,
    error,
  }));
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
  const named = selectRowOfPage(page);
  const isLacking = named !== null && isBandRowLacking(named);
  const lists = useBandLists(names, ownerId, isLacking);
  const isReadAgain = names.every(isBandListReadSinceReturn);
  const { read, isGone } = describeRowRead({
    lists,
    row,
    ownerId,
    isLacking,
    isOnline,
    isReadAgain,
  });
  return isGone ? { ...read, error: ROW_GONE } : read;
}
