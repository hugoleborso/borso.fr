import { type Mutation, useMutation, useMutationState, useQuery } from '@tanstack/react-query';
import { api, readApiError } from '../api';
import type { RowSend } from '../row-send.types';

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
export function useRecordPassage(): RowSend<RecordPassageVariables> {
  return useMutation({
    mutationKey: passageKeys.recording(),
    mutationFn: async (variables: RecordPassageVariables) => {
      const response = await api.api.admin.passages.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}

export function useRunnersPassing(stationId: string): ReadonlySet<string | undefined> {
  const passages = useMutationState({
    filters: { mutationKey: passageKeys.recording(), status: 'pending' },
    select: ({ state }: Mutation<unknown, Error, RecordPassageVariables>) => state.variables,
  });
  const here = passages.filter((passage) => passage?.stationId === stationId);
  return new Set(here.map((passage) => passage?.runnerSlug));
}

// @FollowsBlueprint query-uncached-mutation
export function useDeletePassage(): RowSend<DeletePassageVariables> {
  return useMutation({
    mutationFn: async (variables: DeletePassageVariables) => {
      const response = await api.api.admin.passages.$delete({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}
