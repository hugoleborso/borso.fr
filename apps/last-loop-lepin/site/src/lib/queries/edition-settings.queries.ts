import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api';

// @FollowsBlueprint query-module
export const editionSettingsKeys = {
  all: ['edition-settings'] as const,
  public: (editionSlug: string) => [...editionSettingsKeys.all, 'public', editionSlug] as const,
  admin: (editionSlug: string) => [...editionSettingsKeys.all, 'admin', editionSlug] as const,
};

export type EditionSettingsVariables = Parameters<
  (typeof api.api.admin.editions)[':slug']['settings']['$put']
>[0]['json'];

export function usePublicRegistrationSettings(editionSlug: string) {
  return useQuery({
    queryKey: editionSettingsKeys.public(editionSlug),
    queryFn: async () => {
      const response = await api.api.editions[':slug'].registration.$get({
        param: { slug: editionSlug },
      });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    enabled: editionSlug !== '',
  });
}

export function useAdminEditionSettings(editionSlug: string) {
  return useQuery({
    queryKey: editionSettingsKeys.admin(editionSlug),
    queryFn: async () => {
      const response = await api.api.admin.editions[':slug'].settings.$get({
        param: { slug: editionSlug },
      });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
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
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    onSuccess: (answer) => {
      queryClient.setQueryData(editionSettingsKeys.admin(editionSlug), answer);
      void queryClient.invalidateQueries({ queryKey: editionSettingsKeys.public(editionSlug) });
    },
  });
}
