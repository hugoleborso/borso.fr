/** @Feature bars */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';
import { writeKeepingStaleness } from './cache-write.queries';

const OUTREACH_WRITE_SCOPE = { id: 'outreach-writes' } as const;

export const outreachKeys = {
  all: ['outreach'] as const,
  template: () => [...outreachKeys.all, 'template'] as const,
};

// @FollowsBlueprint query-module
export function useOutreachTemplate() {
  return useQuery({
    queryKey: outreachKeys.template(),
    queryFn: async () => {
      const response = await api.api.outreach.template.$get();
      if (!response.ok) throw new ApiError(response.status, `outreach ${response.status}`, null);
      return response.json();
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useSaveOutreachTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { body: string }) => {
      const response = await api.api.outreach.template.$put({ json: variables });
      if (!response.ok) throw new ApiError(response.status, `outreach ${response.status}`, null);
      return response.json();
    },
    scope: OUTREACH_WRITE_SCOPE,
    onMutate: async (variables) => {
      const key = outreachKeys.template();
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<{ readonly body: string }>(key);
      writeKeepingStaleness(queryClient, key, { body: variables.body });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      writeKeepingStaleness(queryClient, outreachKeys.template(), context?.previous);
    },
    onSuccess: (data) => {
      writeKeepingStaleness(queryClient, outreachKeys.template(), { body: data.body });
    },
  });
}
