import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readFailureBody } from '../api.client';
import { useMutationToasts } from '../toast.hook';
import { removeByPath } from './cache-updates.core';
import { writeOptimistically } from '@borso/shared/query-cache/optimistic-write';
import { COMMITMENT_DELETED_TOAST } from './mutation-toasts.core';
import { todayKeys } from './today.queries';
import { nameCommitments } from './named-texts.core';

const COMMITMENTS_WRITE_SCOPE = { id: 'commitments-writes' } as const;
const HTTP_NOT_FOUND = 404;

export const commitmentKeys = {
  all: ['commitments'] as const,
  open: () => [...commitmentKeys.all, 'open'] as const,
};

type CommitmentsResponse = InferResponseType<typeof api.api.commitments.$get, 200>;

// @FollowsBlueprint query-module
export function useOpenCommitments() {
  return useQuery({
    queryKey: commitmentKeys.open(),
    select: nameCommitments,
    queryFn: async () => {
      const response = await api.api.commitments.$get();
      if (!response.ok) {
        throw new ApiError(response.status, `commitments ${response.status}`, null);
      }
      return await response.json();
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteCommitment() {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  return useMutation({
    scope: COMMITMENTS_WRITE_SCOPE,
    mutationFn: async (variables: { readonly path: string }) => {
      const response = await api.api.commitments[':path{.+}'].$delete({
        param: { path: variables.path },
      });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `commitment deletion ${response.status}`,
          await readFailureBody(response),
        );
      }
      return await response.json();
    },
    onMutate: async (variables) => {
      const listKey = commitmentKeys.open();
      await queryClient.cancelQueries({ queryKey: listKey });
      const undo = writeOptimistically<CommitmentsResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return { items: removeByPath(old.items, variables.path) };
      });
      return { undo };
    },
    onSuccess: () => {
      toasts.confirm(COMMITMENT_DELETED_TOAST);
      void queryClient.invalidateQueries({ queryKey: todayKeys.overview() });
    },
    onError: (failure, _variables, context) => {
      toasts.fail(failure, 'commitments.delete.error');
      const isAlreadyGone = failure instanceof ApiError && failure.status === HTTP_NOT_FOUND;
      if (!isAlreadyGone) context?.undo();
    },
  });
}
