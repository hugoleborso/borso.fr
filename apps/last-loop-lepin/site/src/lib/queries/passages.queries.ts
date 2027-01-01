import { useQuery } from '@tanstack/react-query';
import { selectSendsOf, useMutation } from '@borso/shared/query-cache/row-mutation';
import { api, readApiError } from '../api';

const POLL_INTERVAL_MS = 2_000;

// @FollowsBlueprint query-module
export const passageKeys = {
  all: ['passages'] as const,
  forEdition: (editionSlug: string) => [...passageKeys.all, editionSlug] as const,
  recording: () => [...passageKeys.all, 'recording'] as const,
};

export type RecordPassageVariables = Parameters<typeof api.api.admin.passages.$post>[0]['json'];

export type DeletePassageVariables = Parameters<typeof api.api.admin.passages.$delete>[0]['json'];

async function fetchEditionPassages(editionSlug: string) {
  const response = await api.api.editions[':editionSlug'].passages.$get({
    param: { editionSlug },
  });
  if (!response.ok) throw await readApiError(response);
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
    content: ['loopIndex'],
    mutationKey: passageKeys.recording(),
    mutationFn: async (variables: RecordPassageVariables) => {
      const response = await api.api.admin.passages.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}

export const sendsOfPassages = selectSendsOf<RecordPassageVariables, 'loopIndex'>(
  passageKeys.recording(),
);

// @FollowsBlueprint query-uncached-mutation
export function useDeletePassage() {
  return useMutation({
    mutationFn: async (variables: DeletePassageVariables) => {
      const response = await api.api.admin.passages.$delete({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}
