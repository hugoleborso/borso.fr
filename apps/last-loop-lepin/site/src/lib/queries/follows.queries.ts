import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import {
  type Mutation,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api, readApiError } from '../api';
import { readStoredDeviceId } from '../device-id.utils';
import { applyFollowChange, type FollowChange } from './followed-runners.core';
import { readDeviceId } from './push.queries';
import type { RowSend } from '../row-send.types';

const NO_FOLLOWED_RUNNERS: { readonly runnerSlugs: readonly string[] } = { runnerSlugs: [] };

// @FollowsBlueprint query-module
export const followKeys = {
  all: ['follows'] as const,
  forEdition: (editionSlug: string) => [...followKeys.all, editionSlug] as const,
  change: (editionSlug: string) => [...followKeys.forEdition(editionSlug), 'change'] as const,
};

async function fetchFollowedRunners(editionSlug: string) {
  const deviceId = readStoredDeviceId(deviceStorage);
  if (deviceId === null) return NO_FOLLOWED_RUNNERS;
  const response = await api.api.follows[':edition'].$get({
    param: { edition: editionSlug },
    query: { deviceId },
  });
  if (!response.ok) throw await readApiError(response);
  return response.json();
}

async function sendFollowChange(editionSlug: string, variables: FollowChange) {
  const request = {
    param: { edition: editionSlug, runner: variables.runnerSlug },
    query: { deviceId: readDeviceId() },
  };
  const response = variables.isFollowing
    ? await api.api.follows[':edition'][':runner'].$delete(request)
    : await api.api.follows[':edition'][':runner'].$put(request);
  if (!response.ok) throw await readApiError(response);
  return response.json();
}

export function useFollowedRunners(editionSlug: string) {
  return useQuery({
    queryKey: followKeys.forEdition(editionSlug),
    queryFn: async () => fetchFollowedRunners(editionSlug),
    enabled: editionSlug !== '',
  });
}

export function useRunnersBeingFollowed(editionSlug: string): ReadonlySet<string | undefined> {
  const runnerSlugs = useMutationState({
    filters: { mutationKey: followKeys.change(editionSlug), status: 'pending' },
    select: ({ state }: Mutation<unknown, Error, FollowChange>) => state.variables?.runnerSlug,
  });
  return new Set(runnerSlugs);
}

// @FollowsBlueprint query-pessimistic-mutation
export function useToggleFollow(editionSlug: string): RowSend<FollowChange> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: followKeys.change(editionSlug),
    mutationFn: async (variables: FollowChange) => sendFollowChange(editionSlug, variables),
    onSuccess: async (answer, variables) => {
      const followed = followKeys.forEdition(editionSlug);
      await queryClient.cancelQueries({ queryKey: followed, exact: true });
      queryClient.setQueryData(followed, (known: typeof answer | undefined) =>
        known === undefined
          ? answer
          : { runnerSlugs: applyFollowChange(known.runnerSlugs, variables) },
      );
      void queryClient.invalidateQueries({ queryKey: followed, exact: true });
    },
  });
}
