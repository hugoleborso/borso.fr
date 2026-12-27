/** @Feature bars */

import { useLiveQuery } from '@tanstack/react-db';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ApiError, api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import type { Identified } from './repeated-creation.core';

export const barKeys = {
  all: ['bars'] as const,
  placeSearch: (query: string) => [...barKeys.all, 'placeSearch', query] as const,
};

type BarRow = BandRow<'bars'>;
type BarCreateVariables = Identified<Parameters<typeof api.api.bars.$post>[0]['json']>;
type BarUpdateVariables = { id: string; seen: SeenByAuthor } & Omit<
  Parameters<(typeof api.api.bars)[':id']['$put']>[0]['json'],
  'seen'
>;

const NEW_BAR_DEFAULTS: Omit<BarRow, 'id' | 'name' | 'status'> = {
  notes: '',
  city: null,
  capacity: null,
  contactName: null,
  contactEmail: null,
  contactPhone: null,
  ownerMemberId: null,
  concertMood: null,
  availableSupport: [],
};

// @FollowsBlueprint query-band-read
export function useBarsList() {
  const { collections } = readBand();
  const { data: bars } = useLiveQuery((query) =>
    query
      .from({ bar: collections.bars })
      .orderBy(({ bar }) => bar.name, { stringSort: 'locale' })
      .orderBy(({ bar }) => bar.id),
  );
  return useBandRead(
    ['bars'],
    useMemo(() => ({ bars }), [bars]),
  );
}

// @FollowsBlueprint query-module
export function useBarPlaceSearch(query: string) {
  return useQuery({
    queryKey: barKeys.placeSearch(query),
    queryFn: async () => {
      const response = await api.api.bars.search.$get({ query: { query } });
      if (!response.ok) throw new ApiError(response.status, `search ${response.status}`, null);
      return response.json();
    },
    enabled: query.trim().length > 0,
  });
}

// @FollowsBlueprint query-band-change
export function useCreateBar() {
  const { bars } = readBand().collections;
  return useBandChange((variables: BarCreateVariables) =>
    changeBand('createBar', () => {
      bars.insert({ ...NEW_BAR_DEFAULTS, ...variables });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateBar() {
  const { bars } = readBand().collections;
  return useBandChange(({ id, seen, ...patch }: BarUpdateVariables) =>
    changeBandRow('updateBar', 'bars', id, {
      patch,
      draw: () => {
        bars.update(id, (bar) => {
          Object.assign(bar, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteBar() {
  const { bars } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteBar', () => {
      const isListed = bars.has(id);
      if (isListed) bars.delete(id);
    }),
  );
}
