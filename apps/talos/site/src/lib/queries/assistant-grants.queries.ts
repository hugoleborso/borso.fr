import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readFailureBody } from '../api.client';
import { useMutationToasts } from '../toast.hook';
import { removeById } from './cache-updates.core';
import { ASSISTANT_REVOKED_TOAST } from './mutation-toasts.core';

const ASSISTANT_GRANT_WRITE_SCOPE = { id: 'assistant-grant-writes' } as const;

export const assistantGrantKeys = {
  all: ['assistant-grants'] as const,
  list: () => [...assistantGrantKeys.all, 'list'] as const,
};

type AssistantGrantsResponse = InferResponseType<typeof api.api.oauth.grants.$get, 200>;
export type ListedAssistantGrant = AssistantGrantsResponse['items'][number];

// @FollowsBlueprint query-module
export function useAssistantGrants() {
  return useQuery({
    queryKey: assistantGrantKeys.list(),
    queryFn: async () => {
      const response = await api.api.oauth.grants.$get();
      if (!response.ok) {
        throw new ApiError(response.status, `assistant-grants ${response.status}`, null);
      }
      return await response.json();
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useRevokeAssistantGrant() {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  return useMutation({
    scope: ASSISTANT_GRANT_WRITE_SCOPE,
    mutationFn: async (grantId: string) => {
      const response = await api.api.oauth.grants[':id'].$delete({ param: { id: grantId } });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          'assistant-revocation',
          await readFailureBody(response),
        );
      }
      return await response.json();
    },
    onMutate: async (grantId) => {
      const listKey = assistantGrantKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<AssistantGrantsResponse>(listKey);
      queryClient.setQueryData<AssistantGrantsResponse>(listKey, (old) => {
        if (old === undefined) return old;
        return { items: removeById(old.items, grantId) };
      });
      return { previousList };
    },
    onSuccess: () => {
      toasts.confirm(ASSISTANT_REVOKED_TOAST);
    },
    onError: (failure, _grantId, context) => {
      if (context?.previousList !== undefined) {
        queryClient.setQueryData(assistantGrantKeys.list(), context.previousList);
      }
      toasts.fail(failure, 'settings.assistants.revoke-failed');
    },
  });
}
