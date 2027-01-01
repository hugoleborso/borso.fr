import type { PhotoContentType } from '@domain/runner-limits.core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { api, readApiError } from '../api';

// @FollowsBlueprint query-module
export const runnerKeys = {
  all: ['runners'] as const,
  roster: (editionSlug: string) => [...runnerKeys.all, 'roster', editionSlug] as const,
  details: () => [...runnerKeys.all, 'detail'] as const,
  detail: (editionSlug: string, runnerSlug: string) =>
    [...runnerKeys.details(), editionSlug, runnerSlug] as const,
};

export interface CreateRunnerVariables {
  readonly editionSlug: string;
  readonly displayName: string;
  readonly bib: number;
  readonly photoKey: string | null;
}

export interface PresignRunnerPhotoVariables {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly contentType: PhotoContentType;
}

export function useRunnerRoster(editionSlug: string) {
  return useQuery({
    queryKey: runnerKeys.roster(editionSlug),
    queryFn: async () => {
      const response = await api.api.editions[':editionSlug'].runners.$get({
        param: { editionSlug },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    enabled: editionSlug !== '',
  });
}

export function useRunner(editionSlug: string, runnerSlug: string) {
  return useQuery({
    queryKey: runnerKeys.detail(editionSlug, runnerSlug),
    queryFn: async () => {
      const response = await api.api.editions[':editionSlug'].runners[':runnerSlug'].$get({
        param: { editionSlug, runnerSlug },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    enabled: editionSlug !== '' && runnerSlug !== '',
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCreateRunner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: CreateRunnerVariables) => {
      const response = await api.api.admin.runners.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: runnerKeys.roster(variables.editionSlug) });
    },
  });
}

// @FollowsBlueprint query-uncached-mutation
export function usePresignRunnerPhoto() {
  return useMutation({
    mutationFn: async (variables: PresignRunnerPhotoVariables) => {
      const response = await api.api.admin.media.presign.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}
