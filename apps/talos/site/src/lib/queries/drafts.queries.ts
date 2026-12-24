import { type DraftStatusChange, isDraftReady } from '@domain/draft-status.core';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readFailureBody } from '../api.client';
import { useMutationToasts } from '../toast.hook';
import {
  removeBySlug,
  replaceBySlug,
  selectReadyDraftCountDelta,
  setStatusBySlug,
} from './cache-updates.core';
import {
  writeKeepingStaleness,
  writeOptimistically,
} from '@borso/shared/query-cache/optimistic-write';
import {
  DRAFT_DELETED_TOAST,
  selectDraftReversal,
  selectDraftStatusToast,
} from './mutation-toasts.core';
import { shiftTodayCount, todayKeys } from './today.queries';
import { nameDrafts } from './named-texts.core';

const DRAFTS_WRITE_SCOPE = { id: 'drafts-writes' } as const;

export const draftKeys = {
  all: ['drafts'] as const,
  list: () => [...draftKeys.all, 'list'] as const,
};

type DraftsResponse = InferResponseType<typeof api.api.drafts.$get, 200>;

async function overlayDraftStatus(
  queryClient: QueryClient,
  change: { readonly slug: string; readonly status: DraftStatusChange },
) {
  const listKey = draftKeys.list();
  await queryClient.cancelQueries({ queryKey: listKey });
  const undoStatus = writeOptimistically<DraftsResponse>(queryClient, listKey, (old) => {
    if (old === undefined) return old;
    return { items: setStatusBySlug(old.items, change.slug, change.status) };
  });
  const delta = selectReadyDraftCountDelta(change.status);
  const undoCount = await shiftTodayCount(queryClient, 'readyDraftCount', delta);
  return { undos: [undoStatus, undoCount] };
}

async function overlayDraftRemoval(queryClient: QueryClient, slug: string) {
  const listKey = draftKeys.list();
  await queryClient.cancelQueries({ queryKey: listKey });
  const drafts = queryClient.getQueryData<DraftsResponse>(listKey)?.items ?? [];
  const wasReady = drafts.some((draft) => draft.slug === slug && isDraftReady(draft.status));
  const undoRemoval = writeOptimistically<DraftsResponse>(queryClient, listKey, (old) => {
    if (old === undefined) return old;
    return { items: removeBySlug(old.items, slug) };
  });
  const undoCount = await shiftTodayCount(queryClient, 'readyDraftCount', wasReady ? -1 : 0);
  return { undos: [undoRemoval, undoCount] };
}

// @FollowsBlueprint query-module
export function useDrafts() {
  return useQuery({
    queryKey: draftKeys.list(),
    select: nameDrafts,
    queryFn: async () => {
      const response = await api.api.drafts.$get();
      if (!response.ok) throw new ApiError(response.status, `drafts ${response.status}`, null);
      return await response.json();
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useChangeDraftStatus() {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  const changeDraftStatus = useMutation({
    scope: DRAFTS_WRITE_SCOPE,
    mutationKey: todayKeys.all,
    mutationFn: async (variables: { slug: string; status: DraftStatusChange }) => {
      const response = await api.api.drafts[':slug'].$patch({
        param: { slug: variables.slug },
        json: { status: variables.status },
      });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `draft ${response.status}`,
          await readFailureBody(response),
        );
      }
      return await response.json();
    },
    onMutate: async (variables) => await overlayDraftStatus(queryClient, variables),
    onSuccess: (savedDraft, variables) => {
      const reversal = selectDraftReversal(variables.status);
      toasts.confirm(
        selectDraftStatusToast(variables.status),
        reversal === null
          ? undefined
          : {
              labelKey: 'toast.undo',
              onAction: () => changeDraftStatus.mutate({ slug: variables.slug, status: reversal }),
            },
      );
      writeKeepingStaleness<DraftsResponse>(queryClient, draftKeys.list(), (old) => {
        if (old === undefined) return old;
        return { items: replaceBySlug(old.items, savedDraft) };
      });
    },
    onError: (failure, _variables, context) => {
      toasts.fail(failure, 'drafts.error');
      for (const undo of context?.undos ?? []) undo();
    },
  });
  return changeDraftStatus;
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteDraft() {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  return useMutation({
    scope: DRAFTS_WRITE_SCOPE,
    mutationKey: todayKeys.all,
    mutationFn: async (variables: { slug: string }) => {
      const response = await api.api.drafts[':slug'].$delete({ param: { slug: variables.slug } });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `draft deletion ${response.status}`,
          await readFailureBody(response),
        );
      }
      return await response.json();
    },
    onMutate: async (variables) => await overlayDraftRemoval(queryClient, variables.slug),
    onSuccess: () => {
      toasts.confirm(DRAFT_DELETED_TOAST);
    },
    onError: (failure, _variables, context) => {
      toasts.fail(failure, 'drafts.delete.error');
      for (const undo of context?.undos ?? []) undo();
    },
  });
}
