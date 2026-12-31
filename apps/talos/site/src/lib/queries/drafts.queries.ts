import { type DraftStatusChange, isDraftReady } from '@domain/draft-status.core';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readApiError } from '../api.client';
import { useMutationToasts } from '../toast.hook';
import { restoreCaches, writeOverSnapshot } from './cache-snapshot.queries';
import {
  removeBySlug,
  replaceBySlug,
  selectReadyDraftCountDelta,
  setStatusBySlug,
} from './cache-updates.core';
import {
  DRAFT_DELETED_TOAST,
  selectDraftReversal,
  selectDraftStatusToast,
} from './mutation-toasts.core';
import { todayKeys } from './today.queries';
import { nameDrafts } from './named-texts.core';

const DRAFTS_WRITE_SCOPE = { id: 'drafts-writes' } as const;

export const draftKeys = {
  all: ['drafts'] as const,
  list: () => [...draftKeys.all, 'list'] as const,
};

type DraftsResponse = InferResponseType<typeof api.api.drafts.$get, 200>;
type TodayResponse = InferResponseType<typeof api.api.today.$get, 200>;

async function overlayDraftStatus(
  queryClient: QueryClient,
  change: { readonly slug: string; readonly status: DraftStatusChange },
) {
  const listKey = draftKeys.list();
  const overviewKey = todayKeys.overview();
  return await writeOverSnapshot(queryClient, [listKey, overviewKey], () => {
    queryClient.setQueryData<DraftsResponse>(listKey, (old) => {
      if (old === undefined) return old;
      return { items: setStatusBySlug(old.items, change.slug, change.status) };
    });
    queryClient.setQueryData<TodayResponse>(overviewKey, (old) => {
      if (old === undefined) return old;
      const readyDraftCount = Math.max(
        0,
        old.readyDraftCount + selectReadyDraftCountDelta(change.status),
      );
      return { ...old, readyDraftCount };
    });
  });
}

async function overlayDraftRemoval(queryClient: QueryClient, slug: string) {
  const listKey = draftKeys.list();
  const overviewKey = todayKeys.overview();
  return await writeOverSnapshot(queryClient, [listKey, overviewKey], () => {
    const removed = queryClient
      .getQueryData<DraftsResponse>(listKey)
      ?.items.find((draft) => draft.slug === slug);
    queryClient.setQueryData<DraftsResponse>(listKey, (old) => {
      if (old === undefined) return old;
      return { items: removeBySlug(old.items, slug) };
    });
    queryClient.setQueryData<TodayResponse>(overviewKey, (old) => {
      if (old === undefined || removed === undefined || !isDraftReady(removed.status)) return old;
      return { ...old, readyDraftCount: Math.max(0, old.readyDraftCount - 1) };
    });
  });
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
    mutationFn: async (variables: { slug: string; status: DraftStatusChange }) => {
      const response = await api.api.drafts[':slug'].$patch({
        param: { slug: variables.slug },
        json: { status: variables.status },
      });
      if (!response.ok) throw await readApiError(response, 'draft');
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
      queryClient.setQueryData<DraftsResponse>(draftKeys.list(), (old) => {
        if (old === undefined) return old;
        return { items: replaceBySlug(old.items, savedDraft) };
      });
    },
    onError: (failure, _variables, snapshot) => {
      toasts.fail(failure, 'drafts.error');
      restoreCaches(queryClient, snapshot);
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
    mutationFn: async (variables: { slug: string }) => {
      const response = await api.api.drafts[':slug'].$delete({ param: { slug: variables.slug } });
      if (!response.ok) throw await readApiError(response, 'draft deletion');
      return await response.json();
    },
    onMutate: async (variables) => await overlayDraftRemoval(queryClient, variables.slug),
    onSuccess: () => {
      toasts.confirm(DRAFT_DELETED_TOAST);
    },
    onError: (failure, _variables, snapshot) => {
      toasts.fail(failure, 'drafts.delete.error');
      restoreCaches(queryClient, snapshot);
    },
  });
}
