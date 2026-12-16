import { useMutation, useQuery } from '@tanstack/react-query';
import { ApiError, api } from '../api';

const POLL_INTERVAL_MS = 2_000;

// @FollowsBlueprint query-module
export const passageKeys = {
  all: ['passages'] as const,
  forEdition: (editionSlug: string) => [...passageKeys.all, editionSlug] as const,
};

export type RecordPassageVariables = Parameters<typeof api.api.admin.passages.$post>[0]['json'];

export type DeletePassageVariables = Parameters<typeof api.api.admin.passages.$delete>[0]['json'];

async function fetchEditionPassages(editionSlug: string) {
  const response = await api.api.editions[':editionSlug'].passages.$get({
    param: { editionSlug },
  });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.json();
}

// @FollowsBlueprint query-polling
export function useEditionPassages(editionSlug: string) {
  return useQuery({
    queryKey: passageKeys.forEdition(editionSlug),
    queryFn: async () => fetchEditionPassages(editionSlug),
    refetchInterval: POLL_INTERVAL_MS,
    enabled: editionSlug !== '',
  });
}

export function useArchivedEditionPassages(editionSlug: string) {
  return useQuery({
    queryKey: passageKeys.forEdition(editionSlug),
    queryFn: async () => fetchEditionPassages(editionSlug),
    enabled: editionSlug !== '',
  });
}

// @FollowsBlueprint query-uncached-mutation
export function useRecordPassage() {
  return useMutation({
    mutationFn: async (variables: RecordPassageVariables) => {
      const response = await api.api.admin.passages.$post({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
  });
}

// @FollowsBlueprint query-uncached-mutation
export function useDeletePassage() {
  return useMutation({
    mutationFn: async (variables: DeletePassageVariables) => {
      const response = await api.api.admin.passages.$delete({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
  });
}
