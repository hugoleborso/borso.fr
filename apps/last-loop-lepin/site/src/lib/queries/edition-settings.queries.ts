import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getCurrentTime } from '../../clock-store';
import { selectScheduleRefetchIntervalMs } from '../../components/organisms/shotgun-card.core';
import { api, readApiError } from '../api';
import { isRefusedForOldValues } from '../change-conflict.utils';

// @FollowsBlueprint query-module
export const editionSettingsKeys = {
  all: ['edition-settings'] as const,
  public: (editionSlug: string) => [...editionSettingsKeys.all, 'public', editionSlug] as const,
  admin: (editionSlug: string) => [...editionSettingsKeys.all, 'admin', editionSlug] as const,
};

export type EditionSettingsVariables = Parameters<
  (typeof api.api.admin.editions)[':slug']['settings']['$put']
>[0]['json'];

async function fetchPublicRegistrationSettings(editionSlug: string) {
  const response = await api.api.editions[':slug'].registration.$get({
    param: { slug: editionSlug },
  });
  if (!response.ok) throw await readApiError(response);
  return response.json();
}

export function usePublicRegistrationSettings(editionSlug: string) {
  return useQuery({
    queryKey: editionSettingsKeys.public(editionSlug),
    queryFn: async () => fetchPublicRegistrationSettings(editionSlug),
    enabled: editionSlug !== '',
  });
}

// @FollowsBlueprint query-polling
export function useShotgunScheduleSettings(editionSlug: string) {
  return useQuery({
    queryKey: editionSettingsKeys.public(editionSlug),
    queryFn: async () => fetchPublicRegistrationSettings(editionSlug),
    enabled: editionSlug !== '',
    refetchInterval: (query) =>
      selectScheduleRefetchIntervalMs(query.state.data?.registration, getCurrentTime()),
  });
}

async function fetchAdminEditionSettings(editionSlug: string) {
  const response = await api.api.admin.editions[':slug'].settings.$get({
    param: { slug: editionSlug },
  });
  if (!response.ok) throw await readApiError(response);
  return response.json();
}

export function useAdminEditionSettings(editionSlug: string) {
  return useQuery({
    queryKey: editionSettingsKeys.admin(editionSlug),
    queryFn: async () => fetchAdminEditionSettings(editionSlug),
    enabled: editionSlug !== '',
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useReplaceEditionSettings(editionSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: EditionSettingsVariables) => {
      const response = await api.api.admin.editions[':slug'].settings.$put({
        param: { slug: editionSlug },
        json: variables,
      });
      if (response.ok) return { stored: (await response.json()).settings, refusal: null };
      const refusal = await readApiError(response);
      if (!isRefusedForOldValues(refusal)) throw refusal;
      return { stored: (await fetchAdminEditionSettings(editionSlug)).settings, refusal };
    },
    onSuccess: ({ stored }) => {
      queryClient.setQueryData(editionSettingsKeys.admin(editionSlug), { settings: stored });
      void queryClient.invalidateQueries({ queryKey: editionSettingsKeys.public(editionSlug) });
    },
  });
}
