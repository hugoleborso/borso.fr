/** @Feature bars */

import {
  type QueryClient,
  type QueryMeta,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import { replaceEntityById, settleTemporaryEntity } from './optimistic.utils';
import { writeKeepingStaleness } from './cache-write.queries';
import { readChosenId, withChosenId } from './chosen-identifier.store';

const BARS_WRITE_SCOPE = { id: 'bars-writes' } as const;

export const barKeys = {
  all: ['bars'] as const,
  list: () => [...barKeys.all, 'list'] as const,
  byId: (id: string) => [...barKeys.all, 'byId', id] as const,
  placeSearch: (query: string) => [...barKeys.all, 'placeSearch', query] as const,
};

type BarsListResponse = InferResponseType<typeof api.api.bars.$get>;
type BarRow = BarsListResponse['bars'][number];
type BarCreateVariables = Parameters<typeof api.api.bars.$post>[0]['json'];
type BarUpdateVariables = { id: string } & Parameters<
  (typeof api.api.bars)[':id']['$put']
>[0]['json'];

const NEW_BAR_DEFAULTS: Pick<
  BarRow,
  | 'notes'
  | 'city'
  | 'capacity'
  | 'contactName'
  | 'contactEmail'
  | 'contactPhone'
  | 'ownerMemberId'
  | 'concertMood'
  | 'availableSupport'
> = {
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

function buildOptimisticBar(id: string, input: BarCreateVariables): BarRow {
  return { ...NEW_BAR_DEFAULTS, ...input, id };
}

export function useBarsList() {
  return useQuery({
    queryKey: barKeys.list(),
    queryFn: async () => {
      const response = await api.api.bars.$get();
      if (!response.ok) throw new ApiError(response.status, `bars ${response.status}`, null);
      return response.json();
    },
  });
}

// @FollowsBlueprint query-module
export function useBarPlaceSearch(query: string, meta?: QueryMeta) {
  return useQuery({
    meta,
    queryKey: barKeys.placeSearch(query),
    queryFn: async () => {
      const response = await api.api.bars.search.$get({ query: { query } });
      if (!response.ok) throw new ApiError(response.status, `search ${response.status}`, null);
      return response.json();
    },
    enabled: query.trim().length > 0,
  });
}

// @FollowsBlueprint query-optimistic-insert
export function useCreateBar() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: BARS_WRITE_SCOPE,
    mutationKey: barKeys.all,
    mutationFn: async (variables: BarCreateVariables) => {
      const response = await api.api.bars.$post({ json: withChosenId(variables) });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `create ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = barKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<BarsListResponse>(listKey);
      const temporaryId = readChosenId(variables);
      writeKeepingStaleness<BarsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        const inserted = buildOptimisticBar(temporaryId, variables);
        const next = [...old.bars, inserted].toSorted((left, right) =>
          left.name.localeCompare(right.name),
        );
        return { bars: next };
      });
      return { previousList, temporaryId };
    },
    onSuccess: (data, _vars, context) => {
      writeKeepingStaleness<BarsListResponse>(queryClient, barKeys.list(), (old) => {
        if (old === undefined) return old;
        return { bars: settleTemporaryEntity(old.bars, context.temporaryId, data.bar) };
      });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, barKeys.list(), context.previousList);
      }
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useUpdateBar() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: BARS_WRITE_SCOPE,
    mutationKey: barKeys.all,
    mutationFn: async (variables: BarUpdateVariables) => {
      const { id, ...rest } = variables;
      const response = await api.api.bars[':id'].$put({
        param: { id },
        json: rest,
      });
      if (!response.ok) throw new ApiError(response.status, `update ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = barKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<BarsListResponse>(listKey);
      const { id, ...patch } = variables;
      writeKeepingStaleness<BarsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return {
          bars: replaceEntityById(old.bars, id, (bar) => ({ ...bar, ...patch })),
        };
      });
      return { previousList };
    },
    onSuccess: ({ bar: savedBar }) => {
      writeKeepingStaleness<BarsListResponse>(queryClient, barKeys.list(), (old) => {
        if (old === undefined) return old;
        return { bars: replaceEntityById(old.bars, savedBar.id, () => savedBar) };
      });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, barKeys.list(), context.previousList);
      }
    },
  });
}

function dropBarFromList(queryClient: QueryClient, barId: string): void {
  writeKeepingStaleness<BarsListResponse>(queryClient, barKeys.list(), (old) => {
    if (old === undefined) return old;
    return { bars: old.bars.filter((bar) => bar.id !== barId) };
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteBar() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: BARS_WRITE_SCOPE,
    mutationKey: barKeys.all,
    mutationFn: async (variables: { id: string }) => {
      const response = await api.api.bars[':id'].$delete({ param: { id: variables.id } });
      if (!response.ok) throw new ApiError(response.status, `delete ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = barKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<BarsListResponse>(listKey);
      dropBarFromList(queryClient, variables.id);
      return { previousList };
    },
    onSuccess: (_deleted, variables) => {
      dropBarFromList(queryClient, variables.id);
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, barKeys.list(), context.previousList);
      }
    },
  });
}
