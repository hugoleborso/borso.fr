/** @Feature instruments */

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { DEFAULT_INSTRUMENT_POSITION, FALLBACK_INSTRUMENT_ICON } from '@domain/instrument.core';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import { reorderById, replaceEntityById, settleTemporaryEntity } from './optimistic.utils';
import { writeKeepingStaleness } from './cache-write.queries';
import type { Identified } from './repeated-creation.core';

const INSTRUMENTS_WRITE_SCOPE = { id: 'instruments-writes' } as const;

export const instrumentKeys = {
  all: ['instruments'] as const,
  list: () => [...instrumentKeys.all, 'list'] as const,
};

type InstrumentsListResponse = InferResponseType<typeof api.api.instruments.$get>;
type InstrumentRow = InstrumentsListResponse['instruments'][number];
type InstrumentCreateVariables = Identified<
  Parameters<typeof api.api.instruments.$post>[0]['json']
>;
type InstrumentUpdateVariables = { id: string } & Parameters<
  (typeof api.api.instruments)[':id']['$put']
>[0]['json'];

async function listInstruments() {
  const response = await api.api.instruments.$get();
  if (!response.ok) throw new ApiError(response.status, `instruments ${response.status}`, null);
  return response.json();
}

export function instrumentsListQueryOptions() {
  return queryOptions({
    queryKey: instrumentKeys.list(),
    queryFn: listInstruments,
  });
}

export function useInstrumentsList() {
  return useQuery(instrumentsListQueryOptions());
}

// @FollowsBlueprint query-optimistic-insert
export function useCreateInstrument() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: INSTRUMENTS_WRITE_SCOPE,
    mutationKey: instrumentKeys.all,
    mutationFn: async (variables: InstrumentCreateVariables) => {
      const response = await api.api.instruments.$post({ json: variables });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `create ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = instrumentKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<InstrumentsListResponse>(listKey);
      const temporaryId = variables.id;
      const inserted: InstrumentRow = {
        ...variables,
        id: temporaryId,
        icon: variables.icon ?? FALLBACK_INSTRUMENT_ICON,
        position: variables.position ?? DEFAULT_INSTRUMENT_POSITION,
        players: [],
      };
      writeKeepingStaleness<InstrumentsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return { instruments: [...old.instruments, inserted] };
      });
      return { previousList, temporaryId };
    },
    onSuccess: (data, _vars, context) => {
      writeKeepingStaleness<InstrumentsListResponse>(queryClient, instrumentKeys.list(), (old) => {
        if (old === undefined) return old;
        return {
          instruments: settleTemporaryEntity(old.instruments, context.temporaryId, data.instrument),
        };
      });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, instrumentKeys.list(), context.previousList);
      }
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useUpdateInstrument() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: INSTRUMENTS_WRITE_SCOPE,
    mutationKey: instrumentKeys.all,
    mutationFn: async (variables: InstrumentUpdateVariables) => {
      const { id, ...rest } = variables;
      const response = await api.api.instruments[':id'].$put({
        param: { id },
        json: rest,
      });
      if (!response.ok) throw new ApiError(response.status, `update ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = instrumentKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<InstrumentsListResponse>(listKey);
      const { id, ...patch } = variables;
      writeKeepingStaleness<InstrumentsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return {
          instruments: replaceEntityById(old.instruments, id, (instrument) => ({
            ...instrument,
            ...patch,
          })),
        };
      });
      return { previousList };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, instrumentKeys.list(), context.previousList);
      }
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useReorderInstruments() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: INSTRUMENTS_WRITE_SCOPE,
    mutationKey: instrumentKeys.all,
    mutationFn: async (variables: { instrumentIds: string[] }) => {
      const response = await api.api.instruments.order.$put({ json: variables });
      if (!response.ok) throw new ApiError(response.status, `reorder ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = instrumentKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<InstrumentsListResponse>(listKey);
      writeKeepingStaleness<InstrumentsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return { instruments: reorderById(old.instruments, variables.instrumentIds) };
      });
      return { previousList };
    },
    onSuccess: (data) => {
      writeKeepingStaleness<InstrumentsListResponse>(queryClient, instrumentKeys.list(), {
        instruments: data.instruments,
      });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, instrumentKeys.list(), context.previousList);
      }
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteInstrument() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: INSTRUMENTS_WRITE_SCOPE,
    mutationKey: instrumentKeys.all,
    mutationFn: async (variables: { id: string }) => {
      const response = await api.api.instruments[':id'].$delete({
        param: { id: variables.id },
      });
      if (!response.ok) throw new ApiError(response.status, `delete ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = instrumentKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<InstrumentsListResponse>(listKey);
      writeKeepingStaleness<InstrumentsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return {
          instruments: old.instruments.filter((instrument) => instrument.id !== variables.id),
        };
      });
      return { previousList };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, instrumentKeys.list(), context.previousList);
      }
    },
  });
}
