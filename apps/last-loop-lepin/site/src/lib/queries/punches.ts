import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, isResponseSuccessful, readApiError } from '../api';
import { writeCorrection } from '../punch-correction.core';

const PUNCHES_WRITE_SCOPE = { id: 'punches-writes' } as const;

// @FollowsBlueprint query-module
export const punchKeys = {
  all: ['punches'] as const,
  forRunner: (editionSlug: string, runnerSlug: string) =>
    [...punchKeys.all, editionSlug, runnerSlug] as const,
};

export type RegisterPunchVariables = Parameters<typeof api.api.admin.punches.$post>[0]['json'];

export type CatchupPunchVariables = Parameters<
  typeof api.api.admin.punches.catchup.$post
>[0]['json'];

export type RecordDidNotFinishVariables = Parameters<typeof api.api.admin.dnfs.$post>[0]['json'];

export type SelfPunchVariables = Parameters<(typeof api.api)['self-punches']['$post']>[0]['json'];

export interface CorrectPunchVariables {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly finishedAt: string;
  readonly seenFinishedAt: string;
}

export interface VoidPunchVariables {
  readonly punchId: string;
  readonly editionSlug: string;
  readonly runnerSlug: string;
}

type CachedPunchList = InferResponseType<
  (typeof api.api.editions)[':editionSlug']['runners'][':runnerSlug']['punches']['$get']
>;

export function useRunnerPunches(editionSlug: string, runnerSlug: string, isEnabled = true) {
  return useQuery({
    queryKey: punchKeys.forRunner(editionSlug, runnerSlug),
    queryFn: async () => {
      const response = await api.api.editions[':editionSlug'].runners[':runnerSlug'].punches.$get({
        param: { editionSlug, runnerSlug },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    enabled: isEnabled && editionSlug !== '' && runnerSlug !== '',
  });
}

// @FollowsBlueprint query-uncached-mutation
export function useRegisterPunch() {
  return useMutation({
    mutationFn: async (variables: RegisterPunchVariables) => {
      const response = await api.api.admin.punches.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useVoidPunch() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: PUNCHES_WRITE_SCOPE,
    mutationKey: punchKeys.all,
    mutationFn: async (variables: VoidPunchVariables) => {
      const response = await api.api.admin.punches[':id'].$delete({
        param: { id: variables.punchId },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onMutate: async (variables) => {
      const runnerKey = punchKeys.forRunner(variables.editionSlug, variables.runnerSlug);
      await queryClient.cancelQueries({ queryKey: runnerKey });
      const previousPunches = queryClient.getQueryData<CachedPunchList>(runnerKey);
      queryClient.setQueryData<CachedPunchList>(runnerKey, (old) =>
        old === undefined
          ? old
          : { punches: old.punches.filter((punch) => punch.id !== variables.punchId) },
      );
      return { previousPunches, runnerKey };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousPunches !== undefined) {
        queryClient.setQueryData(context.runnerKey, context.previousPunches);
      }
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCorrectPunch(punchId: string) {
  const queryClient = useQueryClient();
  const mutationKey = ['punch-correction', punchId];
  const isSaving = useIsMutating({ mutationKey }) > 0;
  const correction = useMutation({
    mutationKey,
    scope: PUNCHES_WRITE_SCOPE,
    onError: async (_error, variables) => {
      await queryClient.invalidateQueries({
        queryKey: punchKeys.forRunner(variables.editionSlug, variables.runnerSlug),
      });
    },
    mutationFn: async (variables: CorrectPunchVariables) => {
      const response = await api.api.admin.punches[':id'].$put({
        param: { id: punchId },
        json: {
          finishedAt: variables.finishedAt,
          seen: { finishedAt: variables.seenFinishedAt },
        },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: async ({ punch }, variables) => {
      const queryKey = punchKeys.forRunner(variables.editionSlug, variables.runnerSlug);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<CachedPunchList>(queryKey, (known) =>
        known === undefined ? known : { punches: writeCorrection(known.punches, punch) },
      );
      void queryClient.invalidateQueries({ queryKey });
    },
  });
  return {
    saveCorrection: correction.mutateAsync,
    isSaving,
    isSavingFromEarlierOpening: isSaving && !correction.isPending,
  };
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCatchupPunch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: CatchupPunchVariables) => {
      const response = await api.api.admin.punches.catchup.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: punchKeys.forRunner(variables.editionSlug, variables.runnerSlug),
      });
    },
  });
}

// @FollowsBlueprint query-uncached-mutation
export function useRecordDidNotFinish() {
  return useMutation({
    mutationFn: async (variables: RecordDidNotFinishVariables) => {
      const response = await api.api.admin.dnfs.$post({ json: variables });
      if (!isResponseSuccessful(response)) {
        throw await readApiError(response);
      }
      return response.json();
    },
  });
}

/**
 * @Blueprint query-uncached-mutation
 * @BlueprintName Uncached Mutation
 * @BlueprintUsage Use for a write whose result no cached query holds, so there is nothing to predict and nothing to invalidate.
 * @BlueprintDescription Carries a `mutationFn` and nothing else. The two other mutation shapes both exist to keep a cache honest, and writing an empty `onSuccess` here to look like them would claim a cache relationship that does not exist. What makes this correct rather than forgetful is the module header naming the query that does surface the write, which for a punch is the standings poll rather than a refetch this mutation could trigger.
 */
export function useSelfPunch() {
  return useMutation({
    mutationFn: async (variables: SelfPunchVariables) => {
      const response = await api.api['self-punches'].$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}
