import { writeKeepingStaleness } from '@borso/shared/query-cache/optimistic-write';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api';
import { readStoredDeviceId } from '../device-id.utils';
import { readDeviceId } from './push.queries';

const NO_FOLLOWED_RUNNERS: { readonly runnerSlugs: readonly string[] } = { runnerSlugs: [] };

// @FollowsBlueprint query-module
export const followKeys = {
  all: ['follows'] as const,
  forEdition: (editionSlug: string) => [...followKeys.all, editionSlug] as const,
};

export interface ToggleFollowVariables {
  readonly runnerSlug: string;
  readonly isFollowing: boolean;
}

async function fetchFollowedRunners(editionSlug: string) {
  const deviceId = readStoredDeviceId(deviceStorage);
  if (deviceId === null) return NO_FOLLOWED_RUNNERS;
  const response = await api.api.follows[':edition'].$get({
    param: { edition: editionSlug },
    query: { deviceId },
  });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.json();
}

async function sendFollowChange(editionSlug: string, variables: ToggleFollowVariables) {
  const request = {
    param: { edition: editionSlug, runner: variables.runnerSlug },
    query: { deviceId: readDeviceId() },
  };
  const response = variables.isFollowing
    ? await api.api.follows[':edition'][':runner'].$delete(request)
    : await api.api.follows[':edition'][':runner'].$put(request);
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.json();
}

export function useFollowedRunners(editionSlug: string) {
  return useQuery({
    queryKey: followKeys.forEdition(editionSlug),
    queryFn: async () => fetchFollowedRunners(editionSlug),
    enabled: editionSlug !== '',
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useToggleFollow(editionSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: ToggleFollowVariables) =>
      sendFollowChange(editionSlug, variables),
    onSuccess: (answer) => {
      writeKeepingStaleness(queryClient, followKeys.forEdition(editionSlug), answer);
    },
  });
}
