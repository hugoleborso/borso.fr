import { useQuery, useQueryClient } from '@tanstack/react-query';
import { selectSendsOf, useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { api, isResponseSuccessful, readApiError } from '../api';

const PUNCHES_WRITE_SCOPE = { id: 'punches-writes' } as const;

// @FollowsBlueprint query-module
export const punchKeys = {
  all: ['punches'] as const,
  forRunner: (editionSlug: string, runnerSlug: string) =>
    [...punchKeys.all, editionSlug, runnerSlug] as const,
  registration: () => [...punchKeys.all, 'registration'] as const,
  cancellation: () => [...punchKeys.all, 'cancellation'] as const,
  standingChange: () => [...punchKeys.all, 'standing-change'] as const,
};

export type RegisterPunchVariables = Parameters<typeof api.api.admin.punches.$post>[0]['json'];

export type CatchupPunchVariables = Parameters<
  typeof api.api.admin.punches.catchup.$post
>[0]['json'];

export type RecordDidNotFinishVariables = Parameters<typeof api.api.admin.dnfs.$post>[0]['json'];

export type SelfPunchVariables = Parameters<(typeof api.api)['self-punches']['$post']>[0]['json'];

export interface CorrectPunchVariables {
  readonly punchId: string;
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly finishedAt: string;
}

export interface VoidPunchVariables {
  readonly punchId: string;
  readonly editionSlug: string;
  readonly runnerSlug: string;
}

type StandingRow = Pick<RecordDidNotFinishVariables, 'editionSlug' | 'runnerSlug'>;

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
    mutationKey: punchKeys.registration(),
    mutationFn: async (variables: RegisterPunchVariables) => {
      const response = await api.api.admin.punches.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}

export const sendsOfPunches = selectSendsOf<RegisterPunchVariables>(punchKeys.registration());

export const sendsOfStandings = selectSendsOf<StandingRow>(punchKeys.standingChange());

export const sendsOfCancellations = selectSendsOf<VoidPunchVariables>(punchKeys.cancellation());

// @FollowsBlueprint query-pessimistic-mutation
export function useVoidPunch() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: PUNCHES_WRITE_SCOPE,
    mutationKey: punchKeys.cancellation(),
    mutationFn: async (variables: VoidPunchVariables) => {
      const response = await api.api.admin.punches[':id'].$delete({
        param: { id: variables.punchId },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: async (_answer, variables) => {
      const runnerKey = punchKeys.forRunner(variables.editionSlug, variables.runnerSlug);
      await queryClient.cancelQueries({ queryKey: runnerKey });
      queryClient.setQueryData<CachedPunchList>(runnerKey, (known) =>
        known === undefined
          ? known
          : { punches: known.punches.filter((punch) => punch.id !== variables.punchId) },
      );
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCorrectPunch() {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['finishedAt'],
    scope: PUNCHES_WRITE_SCOPE,
    mutationFn: async (variables: CorrectPunchVariables) => {
      const response = await api.api.admin.punches[':id'].$put({
        param: { id: variables.punchId },
        json: { finishedAt: variables.finishedAt },
      });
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

// @FollowsBlueprint query-pessimistic-mutation
export function useCatchupPunch() {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['loopIndex'],
    mutationKey: punchKeys.standingChange(),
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
    content: ['outAtLoop'],
    mutationKey: punchKeys.standingChange(),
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
