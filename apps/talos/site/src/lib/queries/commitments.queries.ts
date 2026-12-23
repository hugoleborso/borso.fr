import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readFailureBody } from '../api.client';
import { useMutationToasts } from '../toast.hook';
import { removeByPath } from './cache-updates.core';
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

interface CommitmentCacheSnapshot {
  readonly previousList: CommitmentsResponse | undefined;
}

async function overlayCommitmentRemoval(
  queryClient: QueryClient,
  path: string,
): Promise<CommitmentCacheSnapshot> {
  const listKey = commitmentKeys.open();
  await queryClient.cancelQueries({ queryKey: listKey });
  const previousList = queryClient.getQueryData<CommitmentsResponse>(listKey);
  queryClient.setQueryData<CommitmentsResponse>(listKey, (old) => {
    if (old === undefined) return old;
    return { items: removeByPath(old.items, path) };
  });
  return { previousList };
}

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
    onMutate: async (variables) => await overlayCommitmentRemoval(queryClient, variables.path),
    onSuccess: () => {
      toasts.confirm(COMMITMENT_DELETED_TOAST);
      void queryClient.invalidateQueries({ queryKey: todayKeys.overview() });
    },
    onError: (failure, _variables, snapshot) => {
      toasts.fail(failure, 'commitments.delete.error');
      const isAlreadyGone = failure instanceof ApiError && failure.status === HTTP_NOT_FOUND;
      if (!isAlreadyGone && snapshot?.previousList !== undefined) {
        queryClient.setQueryData(commitmentKeys.open(), snapshot.previousList);
      }
    },
  });
}
