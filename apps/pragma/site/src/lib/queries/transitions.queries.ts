/** @Feature transitions */

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api } from '../api.client';
import { upsertTransitionComment } from './transitions.utils';
import { writeKeepingStaleness } from './cache-write.queries';

const TRANSITIONS_WRITE_SCOPE = { id: 'transitions-writes' } as const;

export const transitionKeys = {
  all: ['transition-comments'] as const,
  list: () => [...transitionKeys.all, 'list'] as const,
};

type TransitionsListResponse = InferResponseType<(typeof api.api)['transition-comments']['$get']>;

export function transitionCommentsQueryOptions() {
  return queryOptions({
    queryKey: transitionKeys.list(),
    queryFn: async () => {
      const response = await api.api['transition-comments'].$get();
      if (!response.ok) throw new ApiError(response.status, `transitions ${response.status}`, null);
      return response.json();
    },
  });
}

export function useTransitionCommentsList() {
  return useQuery(transitionCommentsQueryOptions());
}

// @FollowsBlueprint query-optimistic-mutation
export function useSaveTransitionComment() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: TRANSITIONS_WRITE_SCOPE,
    mutationKey: transitionKeys.all,
    mutationFn: async (variables: { a: string; b: string; comment: string }) => {
      const response = await api.api['transition-comments'][':a'][':b'].$put({
        param: { a: variables.a, b: variables.b },
        json: { comment: variables.comment },
      });
      if (!response.ok) throw new ApiError(response.status, `save ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = transitionKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<TransitionsListResponse>(listKey);
      const comment = {
        songAId: variables.a,
        songBId: variables.b,
        comment: variables.comment,
        updatedAt: new Date().toISOString(),
      };
      writeKeepingStaleness<TransitionsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return { comments: upsertTransitionComment(old.comments, comment) };
      });
      return { previousList };
    },
    onError: (_err, _variables, context) => {
      if (context === undefined) return;
      writeKeepingStaleness(queryClient, transitionKeys.list(), context.previousList);
    },
  });
}
