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
  byPair: (songAId: string, songBId: string) =>
    [...transitionKeys.all, 'byPair', songAId, songBId] as const,
};

type TransitionPairOk = Extract<
  InferResponseType<(typeof api.api)['transition-comments'][':a'][':b']['$get']>,
  { comment: unknown }
>;
type TransitionPairCache = TransitionPairOk | null;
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

export function useTransitionComment(songAId: string, songBId: string, isEnabled = true) {
  return useQuery({
    queryKey: transitionKeys.byPair(songAId, songBId),
    queryFn: async () => {
      const response = await api.api['transition-comments'][':a'][':b'].$get({
        param: { a: songAId, b: songBId },
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new ApiError(response.status, `transition ${response.status}`, null);
      return response.json();
    },
    enabled: isEnabled,
  });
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
      const pairKey = transitionKeys.byPair(variables.a, variables.b);
      await queryClient.cancelQueries({ queryKey: pairKey });
      const previousPair = queryClient.getQueryData<TransitionPairCache>(pairKey);
      const optimistic: TransitionPairOk = {
        comment: {
          songAId: variables.a,
          songBId: variables.b,
          comment: variables.comment,
          updatedAt: new Date().toISOString(),
        },
      };
      writeKeepingStaleness<TransitionPairCache>(queryClient, pairKey, optimistic);
      const listKey = transitionKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<TransitionsListResponse>(listKey);
      writeKeepingStaleness<TransitionsListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return { comments: upsertTransitionComment(old.comments, optimistic.comment) };
      });
      return { previousPair, previousList };
    },
    onError: (_err, variables, context) => {
      if (context === undefined) return;
      writeKeepingStaleness(
        queryClient,
        transitionKeys.byPair(variables.a, variables.b),
        context.previousPair,
      );
      writeKeepingStaleness(queryClient, transitionKeys.list(), context.previousList);
    },
  });
}
